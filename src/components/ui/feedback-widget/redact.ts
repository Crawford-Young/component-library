// Pure redaction helpers for feedback capture. Everything the capture module records passes
// through here before it is stored, so a report never carries credentials even if the owner
// forgets to look at it before sending. Redaction is best-effort defence in depth, not a
// guarantee: the issue repo a report lands in must stay private.
//
// Every pass is linear in its input. JSON keys are found by their local shape (a regex that
// starts only at a quote or the beginning of a backslash run, so each stretch of key characters
// is read by at most two starts), and their values are read by a hand-written scanner. Each
// remaining regex either starts only at the beginning of a run (a captured non-run character or
// `^` before it, so no two starts rescan the same run) or has bounded, non-overlapping
// quantifiers. Input past a cap is dropped unscanned.

export const REDACTED = '[redacted]'

const UNPARSEABLE_URL = '[unparseable url]'
// Fallback origin for resolving relative URLs; only the path and query are ever kept.
const DEFAULT_BASE = 'http://localhost'

// Text past this many characters is dropped unscanned and counted as truncated. Redaction runs on
// the main thread inside every patched console.warn/error, linear in its input: 45-60 ms at this
// cap (Node 22, 2026-12) in the worst shapes measured, an encoded quote then `code=a&` repeated
// and `x=%22` then `%3Fcode%3Da%26` repeated (one run decoded with a pair redacted every few
// characters, the second twice, once per run class), so about 400 ms per MB. At most 7,900
// characters are kept, so a larger scan only costs time.
const MAX_REDACT_INPUT = 150_000
// How far a cut walks back looking for the end of the previous token before it cuts hard.
const MAX_TOKEN_LOOKBACK = 512
// A redacted URL keeps at most this many characters: the server rejects longer context fields.
const MAX_URL_LENGTH = 2000
// Raw URL characters parsed per character kept: redaction can collapse long values.
const URL_SCAN_FACTOR = 4

// --- Credential names ---------------------------------------------------------------------------

// Words that mark a credential anywhere in a name (`refreshTokenValue`, `sessionid`, `x_csrf`).
// `code` is separate: JSON error bodies carry `"code": "E_X"`, so only query-string names count it.
const NAME_WORDS: readonly string[] = [
  'token',
  'secret',
  'password',
  'passwd',
  'passphrase',
  'credential',
  'signature',
  'session',
  'cookie',
  'csrf',
  'xsrf',
]
// Words that hide inside ordinary ones (`author`, `monkey`, `keyboard`, `design`, `passenger`,
// `sidebar`), so they only count as a whole part of a name, with or without a plural `s`: split
// on any non-alphanumeric run (`-`, `_`, `.`, `[`, `]`) or a camelCase boundary (`X-Amz-Sig`,
// `user[pwd]`, `userPwd`, `XAPIKey`, `access_pass`).
const NAME_PARTS: ReadonlySet<string> = new Set([
  'key',
  'apikey',
  'auth',
  'oauth',
  'authorization',
  'sig',
  'sid',
  'pass',
  'pwd',
  'jwt',
  'otp',
])
const NAME_PART_SEPARATOR = /[^a-z\d]+/

function nameParts(name: string): string[] {
  return name
    .replace(/%5[BD]/gi, '.')
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1_$2')
    .toLowerCase()
    .split(NAME_PART_SEPARATOR)
}

/** True for a name that carries a credential (`code` excluded: see `isSensitiveParamName`). */
function isCredentialName(name: string): boolean {
  const lower = name.toLowerCase()
  return (
    NAME_WORDS.some((word) => lower.includes(word)) ||
    nameParts(name).some(
      (part) => NAME_PARTS.has(part) || (part.endsWith('s') && NAME_PARTS.has(part.slice(0, -1))),
    )
  )
}

// --- Edits -------------------------------------------------------------------------------------
//
// Each pass reports its replacements as edits against its input instead of rewriting it, so a
// URL-encoded run can tell the characters it kept (written back exactly as they were) from the
// ones a pass wrote.

interface Edit {
  readonly start: number
  readonly end: number
  readonly text: string
}

type Pass = (text: string) => readonly Edit[]

/** Redacted text plus, per character, the input index it was copied from (or INSERTED). */
interface Tracked {
  readonly text: string
  readonly from: readonly number[]
}

const INSERTED = -1

/** A pass replacing each match of the global `pattern` with `replace(match)` where they differ. */
function regexPass(pattern: RegExp, replace: (match: RegExpExecArray) => string): Pass {
  return (text) => {
    const edits: Edit[] = []
    pattern.lastIndex = 0
    // Every pattern given here matches at least one character, so the loop always advances.
    for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
      const next = replace(match)
      if (next !== match[0]) {
        edits.push({ start: match.index, end: match.index + match[0].length, text: next })
      }
    }
    return edits
  }
}

/** `edits` (sorted, non-overlapping) applied to `text`. */
function applyEdits(text: string, edits: readonly Edit[]): string {
  let out = ''
  let last = 0
  for (const edit of edits) {
    out += text.slice(last, edit.start) + edit.text
    last = edit.end
  }
  return out + text.slice(last)
}

/**
 * `applyEdits`, also tracking where each character came from. Characters an edit's text shares
 * with what it replaces at either end (`token=` of `token=[redacted]`) count as copied.
 */
function applyTracked({ text, from }: Tracked, edits: readonly Edit[]): Tracked {
  let out = ''
  const next: number[] = []
  let last = 0
  const copy = (end: number): void => {
    out += text.slice(last, end)
    for (let i = last; i < end; i += 1) next.push(from[i])
  }
  for (const edit of edits) {
    const most = Math.min(edit.end - edit.start, edit.text.length)
    let head = 0
    while (head < most && text.charAt(edit.start + head) === edit.text.charAt(head)) head += 1
    let tail = 0
    while (
      tail < most - head &&
      text.charAt(edit.end - 1 - tail) === edit.text.charAt(edit.text.length - 1 - tail)
    )
      tail += 1
    copy(edit.start + head)
    const written = edit.text.slice(head, edit.text.length - tail)
    out += written
    for (let i = 0; i < written.length; i += 1) next.push(INSERTED)
    last = edit.end - tail
  }
  copy(text.length)
  return { text: out, from: next }
}

// --- JSON: keys found by local shape, at any level of JSON-inside-a-JSON-string -----------------
//
// A quote's escape level is read from the backslashes right before it: none (or an even run of
// escaped backslashes) is the text's own JSON, `\"` is JSON inside a JSON string, `\\\"` one level
// deeper, and so on (a run of 2^level - 1, plus any even number). A key and its value are read at
// the key's level, so nested JSON is redacted in place without decoding the strings around it:
// that works the same when an outer string never closes, has invalid escapes or raw tabs.

const QUOTE = '"'
const BACKSLASH = '\\'
const NEWLINE = '\n'
const JSON_SPACE = ' \t\r\n'
// A scalar ends at whitespace, punctuation, a quote or a backslash (a quote of an outer string).
const SCALAR_STOP = /[\s,"\\[\]{}]/
// A quote, the name (optionally itself in deeper quotes: `"\"token\"":`), a quote of the same
// level, any JSON whitespace, a colon. Groups: the opening backslash run, the deeper quote opening
// the name, the name, the deeper quote closing it, the closing backslash run. Starts only at a
// quote or the beginning of a backslash run, so a long run is never rescanned. Global quote
// parity is never tracked, so an unbalanced quote earlier on the line can't hide a later key.
const JSON_KEY = /(?<!\\)(\\*)"((?:\\+")?)([^"\\\n]+)((?:\\+")?)(\\*)"[ \t\r\n]*:/g

/** How many backslashes start at `start`. */
function backslashRun(text: string, start: number): number {
  let run = 0
  while (text.charAt(start + run) === BACKSLASH) run += 1
  return run
}

/** The escape level of a quote with `run` backslashes before it. */
function quoteLevel(run: number): number {
  let level = 0
  for (let rest = run; rest % 2 === 1; rest = (rest - 1) / 2) level += 1
  return level
}

/**
 * End of the string opening at `quote` (a quote of escape `level`). A string left open ends
 * before a lower-level quote (the string around it closed), at a line break, or at the text end.
 */
function scanString(text: string, quote: number, level: number): number {
  let run = 0
  for (let i = quote + 1; i < text.length; i += 1) {
    const char = text.charAt(i)
    if (char === BACKSLASH) {
      run += 1
      continue
    }
    if (char === QUOTE) {
      const found = quoteLevel(run)
      if (found === level) return i + 1
      if (found < level) return i - run
    } else if (char === NEWLINE) return i
    run = 0
  }
  return text.length
}

function skipSpace(text: string, start: number): number {
  let i = start
  while (i < text.length && JSON_SPACE.includes(text.charAt(i))) i += 1
  return i
}

/**
 * End of the object or array opening at `start`, whose strings are at escape `level`; brackets
 * in strings don't count, and a lower-level quote (the string around it closed) ends it.
 */
function scanContainer(text: string, start: number, level: number): number {
  let depth = 0
  let run = 0
  let i = start
  while (i < text.length) {
    const char = text.charAt(i)
    if (char === BACKSLASH) {
      run += 1
      i += 1
      continue
    }
    if (char === QUOTE) {
      const found = quoteLevel(run)
      if (found < level) return i - run
      if (found === level) {
        i = scanString(text, i, level)
        run = 0
        continue
      }
    } else if (char === '{' || char === '[') depth += 1
    else if (char === '}' || char === ']') {
      depth -= 1
      if (depth === 0) return i + 1
    }
    run = 0
    i += 1
  }
  return text.length
}

/** End of the value at escape `level` starting at `start`; equal to `start` when there is none. */
function jsonValueEnd(text: string, start: number, level: number): number {
  const char = text.charAt(start)
  if (char === '{' || char === '[') return scanContainer(text, start, level)
  const run = backslashRun(text, start)
  if (text.charAt(start + run) === QUOTE) {
    return quoteLevel(run) === level ? scanString(text, start + run, level) : start
  }
  let i = start
  while (i < text.length && !SCALAR_STOP.test(text.charAt(i))) i += 1
  return i
}

/** Every credential-named key loses its whole value, whatever its type, nesting or level. */
function jsonEdits(text: string): Edit[] {
  const edits: Edit[] = []
  JSON_KEY.lastIndex = 0
  for (let key = JSON_KEY.exec(text); key; key = JSON_KEY.exec(text)) {
    const [match, open, wrapOpen, name, wrapClose, close] = key
    const level = quoteLevel(open.length)
    if (quoteLevel(close.length) !== level || wrapOpen !== wrapClose || !isCredentialName(name))
      continue
    const valueStart = skipSpace(text, key.index + match.length)
    const end = jsonValueEnd(text, valueStart, level)
    if (end === valueStart) continue
    edits.push({ start: valueStart, end, text: `${close}"${REDACTED}${close}"` })
    JSON_KEY.lastIndex = end
  }
  return edits
}

// --- HTML: `<input name="password" value="…">` ------------------------------------------------

// A start tag, read to the next `<`, since a quoted value can hold `>` (over-reaching only widens
// a credential-named tag); matches never overlap, so nothing is rescanned. Markup logged inside a
// JSON string has its double quotes escaped (`name=\"password\"`, `\\\"` a level deeper), so an
// attribute's double quote may follow a backslash run.
const HTML_TAG = /<[a-z][^<]*/gi
const HTML_NAME_ATTR = /\b(?:name|type|id)[ \t]{0,8}=[ \t]{0,8}\\*(["'])([^"'<>\\]{1,128})\\*\1/gi
// Groups: the backslash run escaping a double quote, the opening quote. The value is read by
// `doubleQuotedEnd` or `singleQuotedEnd`.
const HTML_VALUE_ATTR = /\b(?:value|content)[ \t]{0,8}=[ \t]{0,8}(\\*)(["'])/gi
const SINGLE_QUOTE = "'"

/**
 * End of the double-quoted value opening before `start` at escape `level`, or -1 when no quote
 * follows. Markup has no backslash escapes, so any quote of that level or deeper (a markup
 * backslash before it adds a level) closes it; a lower-level quote is the JSON string around the
 * markup closing first, so the value stops before that quote's backslashes.
 */
function doubleQuotedEnd(tag: string, start: number, level: number): number {
  let run = 0
  for (let i = start; i < tag.length; i += 1) {
    const char = tag.charAt(i)
    if (char === QUOTE) return quoteLevel(run) >= level ? i + 1 : i - run
    run = char === BACKSLASH ? run + 1 : 0
  }
  return -1
}

/** End of the single-quoted value opening before `start`, or -1 when it never closes. */
function singleQuotedEnd(tag: string, start: number): number {
  const close = tag.indexOf(SINGLE_QUOTE, start)
  return close < 0 ? close : close + 1
}

/** Quoted `value` / `content` attributes of a tag whose `name`, `type` or `id` is a credential. */
function htmlEdits(text: string): Edit[] {
  const edits: Edit[] = []
  HTML_TAG.lastIndex = 0
  for (let match = HTML_TAG.exec(text); match; match = HTML_TAG.exec(text)) {
    const tag = match[0]
    if (![...tag.matchAll(HTML_NAME_ATTR)].some((attr) => isCredentialName(attr[2]))) continue
    HTML_VALUE_ATTR.lastIndex = 0
    for (let attr = HTML_VALUE_ATTR.exec(tag); attr; attr = HTML_VALUE_ATTR.exec(tag)) {
      const [attribute, escape, quote] = attr
      const open = attr.index + attribute.length
      const end =
        quote === QUOTE
          ? doubleQuotedEnd(tag, open, quoteLevel(escape.length))
          : singleQuotedEnd(tag, open)
      if (end < 0) continue
      // The value is rewritten whole, escape and closing quote included, so a JSON string around
      // it stays valid, even when that string closed before the value did.
      const close = quote === QUOTE ? escape : ''
      edits.push({
        start: match.index + open - escape.length - 1,
        end: match.index + end,
        text: `${escape}${quote}${REDACTED}${close}${quote}`,
      })
      HTML_VALUE_ATTR.lastIndex = end
    }
  }
  return edits
}

// --- Prose: `name: value`, `name = value`, `name is value`, `name value` ------------------------

// A name ending in one of these is a credential before any separator, a bare space included
// (over-redaction like `token expired` is accepted).
const PROSE_SUFFIX =
  /(?:password|passwd|passphrase|token|secret|api[_-]?key|sid|pwd|jwt|otp|cookie|signature)s?$/i
// Group 1 is the character before the name (empty at the start), so a name always starts a run;
// group 3 is a quote closing the name and group 4 the `:` or `=` separator.
const PROSE_NAME =
  /(^|[^\w-])([\w-]+)(['"]?)(?:[ \t]{0,8}([:=])[ \t]{0,8}|[ \t]{1,8}(?:is[ \t]{1,8})?)/g
const PROSE_VALUE_STOP = /[\s,;&'"}\])]/

/**
 * Names that are credentials only before `:` or `=` (`x-auth: …`, `clientSecretValue = …`), so
 * `unique key prop` stays; a credential suffix counts before a bare space too.
 */
function isProseCredential(name: string, assigned: boolean): boolean {
  return PROSE_SUFFIX.test(name) || (assigned && isCredentialName(name))
}

/**
 * End of the prose value at `start`: quoted (to its quote or line end; an escaped quote inside a
 * JSON string to its closing quote of the same level), bracketed, or a word. A word ends before an
 * escaped quote, so the backslash closing a JSON string stays; other backslashes are part of it.
 */
function proseValueEnd(text: string, start: number): number {
  const first = text.charAt(start)
  if (first === '{' || first === '[') return scanContainer(text, start, 0)
  if (first === '"' || first === "'") {
    for (let i = start + 1; i < text.length; i += 1) {
      const char = text.charAt(i)
      if (char === first) return i + 1
      if (char === NEWLINE) return i
    }
    return text.length
  }
  let i = start
  while (i < text.length) {
    const run = backslashRun(text, i)
    if (run > 0) {
      const level = quoteLevel(run)
      if (level > 0 && text.charAt(i + run) === QUOTE) {
        return i === start ? scanString(text, i + run, level) : i
      }
      i += run
    } else if (PROSE_VALUE_STOP.test(text.charAt(i))) return i
    else i += 1
  }
  return i
}

function proseEdits(text: string): Edit[] {
  const edits: Edit[] = []
  PROSE_NAME.lastIndex = 0
  for (let match = PROSE_NAME.exec(text); match; match = PROSE_NAME.exec(text)) {
    const start = match.index + match[0].length
    // Resume on the separator's last character (never a name character) so the value can be
    // read as the next name: `the password is x`.
    PROSE_NAME.lastIndex = start - 1
    // Group 4 is the `:` or `=` separator; it is absent for `name value` and `name is value`.
    const assigned = match[4] !== undefined
    // A quoted word followed by another word is not a name: `the "password" field`.
    if (match[3] !== '' && !assigned) continue
    // An earlier pass's `[redacted]`, bare or in (escaped) quotes, is left as it is.
    const opener = start + backslashRun(text, start)
    const quoted = text.charAt(opener) === '"' || text.charAt(opener) === "'"
    if (text.startsWith(REDACTED, quoted ? opener + 1 : start)) continue
    if (!isProseCredential(match[2], assigned)) continue
    const end = proseValueEnd(text, start)
    if (end === start) continue
    edits.push({ start, end, text: REDACTED })
    PROSE_NAME.lastIndex = end
  }
  return edits
}

// --- Token shapes and query pairs -------------------------------------------------------------

const SECRET_PASSES: readonly Pass[] = [
  // Credential header lines: everything after the separator to the end of the line.
  regexPass(
    /\b(proxy-authorization|authorization|set-cookie|cookie|x-api-key)[ \t]{0,8}[:=][^\n]*/gi,
    ([, name]) => `${name}: ${REDACTED}`,
  ),
  regexPass(/(\bBearer\s{1,8})[A-Za-z0-9\-._~+/]+=*/gi, ([, bearer]) => `${bearer}${REDACTED}`),
  regexPass(/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, () => REDACTED),
  // Starts only where a base64url run starts: `eyJ-eyJ-…` would otherwise rescan the run per `-`.
  regexPass(/(^|[^\w-])eyJ[\w-]+\.[\w-]+\.[\w-]+/g, ([, before]) => `${before}${REDACTED}`),
]

// A query-style pair; group 1 is the character before the name, so a name always starts a run.
// The value ends before an escaped quote (a backslash run only counts with no quote after it), so
// a pair inside a JSON string keeps the backslash that closes the string.
const QUERY_PAIR = /(^|[^\w.[\]%-])([\w.[\]%-]+)=(?:[^&\s"'#;\\]|\\+(?![\\"]))+/g
const HEX_RUN = /\b[0-9a-f]{32,}\b/gi
// Long runs of base64/base64url characters that mix digits and both letter cases: random-looking
// enough to be a key, unlike a long word or a kebab-case path segment.
const BASE64_RUN = /[A-Za-z0-9+_-]{32,}={0,2}/g
const looksRandom = (run: string): boolean =>
  /[0-9]/.test(run) && /[a-z]/.test(run) && /[A-Z]/.test(run)

// Characters a secret token can contain; a cut never stops inside a run of them if it can help.
const TOKEN_CHAR = /[\w+/=.~%-]/

/** The first `max` characters of `text`, moved back to the end of a token when one is near. */
function cutAtTokenBoundary(text: string, max: number): string {
  if (text.length <= max || !TOKEN_CHAR.test(text.charAt(max))) return text.slice(0, max)
  for (let i = max; i > Math.max(0, max - MAX_TOKEN_LOOKBACK); i -= 1) {
    if (!TOKEN_CHAR.test(text.charAt(i - 1))) return text.slice(0, i)
  }
  return text.slice(0, max)
}

const PASSES: readonly Pass[] = [
  ...SECRET_PASSES,
  htmlEdits,
  // JSON fields keep `"code": "E_X"` (credential names only); query pairs also scrub `code=`.
  jsonEdits,
  regexPass(QUERY_PAIR, ([pair, before, name]) =>
    isSensitiveParamName(name) ? `${before}${name}=${REDACTED}` : pair,
  ),
  proseEdits,
  regexPass(HEX_RUN, () => REDACTED),
  regexPass(BASE64_RUN, ([run]) => (looksRandom(run) ? REDACTED : run)),
]

function redactPlainText(text: string): string {
  return PASSES.reduce((out, pass) => applyEdits(out, pass(out)), text)
}

/** `redactPlainText`, tracking which output characters were copied from `text`. */
function redactTracked(text: string): Tracked {
  const from: number[] = []
  for (let i = 0; i < text.length; i += 1) from.push(i)
  let tracked: Tracked = { text, from }
  for (const pass of PASSES) {
    const edits = pass(tracked.text)
    if (edits.length > 0) tracked = applyTracked(tracked, edits)
  }
  return tracked
}

// A run of percent-encoded characters, the characters `encodeURIComponent` leaves raw and `+`.
// Group 2 is the run; group 1 is the character before it, a stray `%` included, so a run is never
// rescanned. One holding an encoded quote may be URL-encoded JSON.
const ENCODED_RUN = /(^|[^\w.~!*'()+-])((?:%[0-9A-Fa-f]{2}|[\w.~!*'()+-])+)/g
// The same, also taking the reserved characters `encodeURI` leaves raw (`:`, `,`, `/`, `=` …
// split encodeURI-shaped JSON and base64 values otherwise).
const URI_RUN = /(^|[^\w.~!*'()+;,/?:@&=$#-])((?:%[0-9A-Fa-f]{2}|[\w.~!*'()+;,/?:@&=$#-])+)/g
// A raw reserved character: a URI run without one is a single encoded run, already redacted.
const URI_RESERVED = /[;,/?:@&=$#]/
const ENCODED_QUOTE = /%22/i
const ENCODED_SPACE = /%20/g
const PERCENT = '%'
const PLUS = '+'
const PERCENT_BYTE_LENGTH = 3
const HEX = 16
// What a byte outside well-formed UTF-8 decodes to. It is never written back: every character a
// pass keeps is copied from the run as written, so the byte survives as its own `%XX`.
const UNDECODABLE = '\uFFFD'
const ASCII_END = 0x80
const CONTINUATION_LOW = 0x80
const CONTINUATION_HIGH = 0xbf

/** Well-formed UTF-8 (Unicode Table 3-7): lead byte range, sequence length, second byte range. */
const UTF8_LEADS: readonly (readonly [number, number, number, number, number])[] = [
  [0xc2, 0xdf, 2, 0x80, 0xbf],
  [0xe0, 0xe0, 3, 0xa0, 0xbf],
  [0xe1, 0xec, 3, 0x80, 0xbf],
  [0xed, 0xed, 3, 0x80, 0x9f],
  [0xee, 0xef, 3, 0x80, 0xbf],
  [0xf0, 0xf0, 4, 0x90, 0xbf],
  [0xf1, 0xf3, 4, 0x80, 0xbf],
  [0xf4, 0xf4, 4, 0x80, 0x8f],
]

/** Length of the well-formed UTF-8 sequence starting at `start`, or 0 when there is none. */
function sequenceLength(bytes: readonly number[], start: number): number {
  const lead = bytes[start]
  if (lead < ASCII_END) return 1
  const shape = UTF8_LEADS.find(([low, high]) => lead >= low && lead <= high)
  if (!shape) return 0
  const [, , length, secondLow, secondHigh] = shape
  for (let k = 1; k < length; k += 1) {
    const byte = bytes[start + k]
    const low = k === 1 ? secondLow : CONTINUATION_LOW
    const high = k === 1 ? secondHigh : CONTINUATION_HIGH
    if (!(byte >= low && byte <= high)) return 0
  }
  return length
}

/** A decoded run, and where in the run each decoded character starts (one more: its length). */
interface DecodedRun {
  readonly text: string
  readonly starts: readonly number[]
}

/**
 * `run` decoded as UTF-8 (`+` as a space when `form`). The low half of a surrogate pair starts
 * where its sequence ends, so a span holding the high half carries the whole sequence.
 */
function decodeRun(run: string, form: boolean): DecodedRun {
  let text = ''
  const starts: number[] = []
  let i = 0
  while (i < run.length) {
    const char = run.charAt(i)
    if (char !== PERCENT) {
      text += form && char === PLUS ? ' ' : char
      starts.push(i)
      i += 1
      continue
    }
    // Every `%` in a run starts a `%XX` byte.
    const bytes: number[] = []
    for (let at = i; run.charAt(at) === PERCENT; at += PERCENT_BYTE_LENGTH) {
      bytes.push(Number.parseInt(run.slice(at + 1, at + PERCENT_BYTE_LENGTH), HEX))
    }
    for (let k = 0; k < bytes.length;) {
      const at = i + k * PERCENT_BYTE_LENGTH
      const length = sequenceLength(bytes, k)
      // Only well-formed sequences reach decodeURIComponent, so it never throws.
      const decoded =
        length > 0
          ? decodeURIComponent(run.slice(at, at + length * PERCENT_BYTE_LENGTH))
          : UNDECODABLE
      text += decoded
      starts.push(at)
      if (decoded.length > 1) starts.push(at + length * PERCENT_BYTE_LENGTH)
      k += Math.max(length, 1)
    }
    i += bytes.length * PERCENT_BYTE_LENGTH
  }
  starts.push(run.length)
  return { text, starts }
}

/**
 * The redacted run: each span of characters a pass kept is copied from `run` exactly as written
 * (raw or encoded, any hex case, `+` or `%20`), and only what a pass wrote is encoded, with `+`
 * for a space in a form-encoded run.
 */
function spliceRun(run: string, starts: readonly number[], clean: Tracked, form: boolean): string {
  const { text, from } = clean
  let out = ''
  for (let i = 0; i < text.length;) {
    let j = i + 1
    if (from[i] === INSERTED) {
      while (j < text.length && from[j] === INSERTED) j += 1
      // Only ASCII is ever written (`[redacted]`, quotes, `: `), so this never throws.
      const written = encodeURIComponent(text.slice(i, j))
      out += form ? written.replace(ENCODED_SPACE, PLUS) : written
    } else {
      while (j < text.length && from[j] === from[j - 1] + 1) j += 1
      out += run.slice(starts[from[i]], starts[from[j - 1] + 1])
    }
    i = j
  }
  return out
}

/**
 * Each run of `pattern` in `text` that holds an encoded quote, and that `skip` does not pass over,
 * decoded (`+` as a space, as in a form body; a byte that is not UTF-8, like a stray `%FF` or an
 * `escape()` latin-1 `%E9`, decodes to a placeholder) and redacted once (never decoded again:
 * nested encodings would cost quadratic time). Only the redacted spans change: everything else
 * is kept byte for byte, so an encoded `&`, `=` or `/` never turns into a delimiter.
 */
function redactRuns(text: string, pattern: RegExp, skip: (run: string) => boolean): string {
  return text.replace(pattern, (match, before: string, run: string) => {
    if (!ENCODED_QUOTE.test(run) || skip(run)) return match
    const form = run.includes(PLUS)
    const { text: decoded, starts } = decodeRun(run, form)
    const clean = redactTracked(decoded)
    if (clean.text === decoded) return match
    return `${before}${spliceRun(run, starts, clean, form)}`
  })
}

/**
 * URL-encoded JSON in free text (`state=%7B%22token%22…`), redacted in two rounds. First each
 * encoded run, which starts after any raw `=` or `?`, so an encoded `code%3D…` right after a raw
 * `a=` is read as its own pair; then each run that also takes `encodeURI`'s raw reserved
 * characters, so encodeURI-shaped JSON (`%7B%22token%22:%22…`) is read whole. A URI run with no
 * raw reserved character is one encoded run the first round already redacted, and is skipped.
 */
function redactEncoded(text: string): string {
  const encoded = redactRuns(text, ENCODED_RUN, () => false)
  return redactRuns(encoded, URI_RUN, (run) => !URI_RESERVED.test(run))
}

function redactText(text: string): string {
  return redactPlainText(redactEncoded(text))
}

/**
 * The first `max` characters of `text`, plus a marker counting what was cut from it and the
 * `dropped` characters cut before it, if any.
 */
export function truncate(text: string, max: number, dropped = 0): string {
  const kept = text.slice(0, max)
  const total = dropped + text.length - kept.length
  return total > 0 ? `${kept}… [truncated ${total} chars]` : kept
}

export function isSensitiveParamName(name: string): boolean {
  return name.toLowerCase().includes('code') || isCredentialName(name)
}

/** `[redacted]` when `redactSecrets` finds something to scrub in `text`, else undefined. */
function scrubbed(text: string): string | undefined {
  return redactSecrets(text) === text ? undefined : REDACTED
}

// A `data:` URI is never kept: only its MIME type and length (`data:image/png;… [N chars]`).
const DATA_URL = /^\s*data:([\w.+/-]{0,64})/i

/**
 * Path plus query of `input`, resolved against `base`; origin and hash are dropped and every
 * query value whose name looks like a credential becomes `[redacted]`. The result is cut to
 * 2,000 characters (a `data:` URI to its MIME type), with a marker counting what was cut.
 */
export function redactUrl(input: string, base: string = DEFAULT_BASE): string {
  const data = DATA_URL.exec(input)
  if (data) return `data:${data[1]};… [${input.length} chars]`
  const head = cutAtTokenBoundary(input, MAX_URL_LENGTH * URL_SCAN_FACTOR)
  let url: URL
  try {
    url = new URL(head, base)
  } catch {
    return UNPARSEABLE_URL
  }
  const path = url.pathname
    .split('/')
    .map((segment) => scrubbed(segment) ?? segment)
    .join('/')
  const pairs = [...url.searchParams].map(([name, value]) => {
    const hidden = isSensitiveParamName(name) ? REDACTED : (scrubbed(value) ?? undefined)
    return `${encodeURIComponent(name)}=${hidden ?? encodeURIComponent(value)}`
  })
  const clean = pairs.length > 0 ? `${path}?${pairs.join('&')}` : path
  return truncate(clean, MAX_URL_LENGTH, input.length - head.length)
}

/** The redacted head of `text` and how many raw characters past the cap were dropped. */
function redactHead(text: string): { readonly clean: string; readonly dropped: number } {
  const head = cutAtTokenBoundary(text, MAX_REDACT_INPUT)
  return { clean: redactText(head), dropped: text.length - head.length }
}

/**
 * Scrubs secret-looking substrings (tokens, keys, credential headers and fields) out of free
 * text. Input past 150,000 characters is dropped unscanned and reported as truncated.
 */
export function redactSecrets(text: string): string {
  const { clean, dropped } = redactHead(text)
  return truncate(clean, clean.length, dropped)
}

/**
 * Redacts the whole of `text` (up to the same cap as `redactSecrets`), then keeps the first `max`
 * characters of the result: a cut before redaction could split a credential from its key. The
 * marker counts what was dropped at the cap plus what was cut after redaction.
 */
export function redactAndTruncate(text: string, max: number): string {
  const { clean, dropped } = redactHead(text)
  return truncate(clean, max, dropped)
}

function formatArg(arg: unknown): string {
  try {
    if (typeof arg === 'string') return arg
    if (arg instanceof Error) return arg.stack ?? `${arg.name}: ${arg.message}`
    if (arg === null || typeof arg !== 'object') return String(arg)
    return JSON.stringify(arg)
  } catch {
    // A throwing `stack` getter or `toJSON`, a cycle, a BigInt: fall back to String(), and to a
    // placeholder when even that throws (a revoked Proxy, a null-prototype object).
    try {
      return String(arg)
    } catch {
      return `[unprintable ${typeof arg}]`
    }
  }
}

/** Renders console arguments roughly the way the browser console prints them; never throws. */
export function formatConsoleArgs(args: readonly unknown[]): string {
  return args.map(formatArg).join(' ')
}
