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
// the main thread inside every patched console.warn/error, linear in its input: about 45 ms at
// this cap (Node 22, 2026-12) in the worst shape measured, `%22a=b&` repeated (each run decoded
// and redacted on its own), so about 300 ms per MB. At most 7,900 characters are kept, so a
// larger scan only costs time.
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
function redactJson(text: string): string {
  let out = ''
  let last = 0
  JSON_KEY.lastIndex = 0
  for (let key = JSON_KEY.exec(text); key; key = JSON_KEY.exec(text)) {
    const [match, open, wrapOpen, name, wrapClose, close] = key
    const level = quoteLevel(open.length)
    if (quoteLevel(close.length) !== level || wrapOpen !== wrapClose || !isCredentialName(name))
      continue
    const valueStart = skipSpace(text, key.index + match.length)
    const end = jsonValueEnd(text, valueStart, level)
    if (end === valueStart) continue
    out += `${text.slice(last, valueStart)}${close}"${REDACTED}${close}"`
    last = end
    JSON_KEY.lastIndex = end
  }
  return out + text.slice(last)
}

// --- HTML: `<input name="password" value="…">` ------------------------------------------------

// A start tag, read to the next `<`, since a quoted value can hold `>` (over-reaching only widens
// a credential-named tag); matches never overlap, so nothing is rescanned.
const HTML_TAG = /<[a-z][^<]*/gi
const HTML_NAME_ATTR = /\b(?:name|type|id)[ \t]{0,8}=[ \t]{0,8}(["'])([^"'<>]{1,128})\1/gi
const HTML_VALUE_ATTR = /(\b(?:value|content)[ \t]{0,8}=[ \t]{0,8})("[^"<]*"|'[^'<]*')/gi

/** Quoted `value` / `content` attributes of a tag whose `name`, `type` or `id` is a credential. */
function redactHtml(text: string): string {
  return text.replace(HTML_TAG, (tag) => {
    const named = [...tag.matchAll(HTML_NAME_ATTR)].some((attr) => isCredentialName(attr[2]))
    if (!named) return tag
    return tag.replace(HTML_VALUE_ATTR, (_attr, prefix: string, value: string) => {
      const quote = value.charAt(0)
      return `${prefix}${quote}${REDACTED}${quote}`
    })
  })
}

// --- HTML inside a JSON string: `<input name=\"password\" value=\"…\">` (#480) -----------------
//
// Markup logged inside a JSON string has its double quotes escaped (`name=\"password\"`, `\\\"` a
// level deeper), which the plain-quote pass above never reads. This pass runs last, on the text
// every other pass has already redacted, so it can't hide anything they read, and it only ever
// replaces a value's text with `[redacted]`: the escape runs and quotes around the value, and all
// text outside it, stay as they are. A value never runs past a backslash run before a double quote
// (it stops before the run), so what it replaces is whole escapes with no JSON quote among them,
// and a JSON string around the markup still parses.

// Groups: the backslash run, the quote, the name (a closing escape run is read as part of it,
// `password\`, which the name split drops).
const HTML_ESCAPED_NAME_ATTR =
  /\b(?:name|type|id)[ \t]{0,8}=[ \t]{0,8}(\\+)(["'])([^"'<>]{1,128})\2/gi
// Groups: the backslash run (possibly empty), the opening quote. The value is read by
// `escapedValueEnd`.
const HTML_ESCAPED_VALUE_ATTR = /\b(?:value|content)[ \t]{0,8}=[ \t]{0,8}(\\*)(["'])/gi
const NOT_NAMED = -1

/**
 * The deepest escape level of a credential `name`, `type` or `id` in escaped quotes in `tag`, or
 * `NOT_NAMED` when it has none.
 */
function escapedNameLevel(tag: string): number {
  let level = NOT_NAMED
  for (const [, escape, , name] of tag.matchAll(HTML_ESCAPED_NAME_ATTR)) {
    if (isCredentialName(name)) level = Math.max(level, quoteLevel(escape.length))
  }
  return level
}

/**
 * End of the text of the value opening at `start` with `quote`, before the backslash run of the
 * quote that ends it, or -1 when none does. Markup has no backslash escapes, so a double-quoted
 * value ends at the next double quote of any level (the value's own, or the JSON string around
 * the markup closing first). A single-quoted one ends at the next single quote, or at a double
 * quote below escape level `floor` (a JSON string around the markup closing first).
 */
function escapedValueEnd(tag: string, start: number, quote: string, floor: number): number {
  let run = 0
  for (let i = start; i < tag.length; i += 1) {
    const char = tag.charAt(i)
    if (char === quote || (char === QUOTE && quoteLevel(run) < floor)) return i - run
    run = char === BACKSLASH ? run + 1 : 0
  }
  return -1
}

/**
 * The text of each `value` / `content` attribute in `tag` opened by an escaped double quote
 * becomes `[redacted]`, and, when an escaped credential name at `level` names the tag, so does
 * each opened by a single quote (escaped or not; the plain pass reads those of a plainly named
 * tag). A double quote with no escape level (none, or an even backslash run) is the JSON string's
 * own end, so that value is left alone.
 */
function redactEscapedValues(tag: string, level: number): string {
  // A single-quoted value never runs past a quote that closes the JSON string around the markup.
  const floor = Math.max(1, level)
  let out = ''
  let last = 0
  HTML_ESCAPED_VALUE_ATTR.lastIndex = 0
  for (
    let attr = HTML_ESCAPED_VALUE_ATTR.exec(tag);
    attr;
    attr = HTML_ESCAPED_VALUE_ATTR.exec(tag)
  ) {
    const [attribute, escape, quote] = attr
    if (quote === QUOTE ? quoteLevel(escape.length) === 0 : level === NOT_NAMED) continue
    const open = attr.index + attribute.length
    const end = escapedValueEnd(tag, open, quote, floor)
    if (end < 0) continue
    out += `${tag.slice(last, open)}${REDACTED}`
    last = end
    HTML_ESCAPED_VALUE_ATTR.lastIndex = end
  }
  return out + tag.slice(last)
}

/**
 * Escaped-quote values of a tag named as a credential by a plain-quoted or an escaped-quoted
 * `name`, `type` or `id`, and single-quoted ones of a tag named by an escaped one. A single-quoted
 * value stops at a double quote below the deepest escaped credential name's level (at least 1).
 */
function redactEscapedHtml(text: string): string {
  return text.replace(HTML_TAG, (tag) => {
    const level = escapedNameLevel(tag)
    const named =
      level !== NOT_NAMED ||
      [...tag.matchAll(HTML_NAME_ATTR)].some((attr) => isCredentialName(attr[2]))
    return named ? redactEscapedValues(tag, level) : tag
  })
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

function redactProse(text: string): string {
  let out = ''
  let last = 0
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
    out += text.slice(last, start) + REDACTED
    last = end
    PROSE_NAME.lastIndex = end
  }
  return out + text.slice(last)
}

// --- Token shapes and query pairs -------------------------------------------------------------

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  // Credential header lines: everything after the separator to the end of the line.
  [
    /\b(proxy-authorization|authorization|set-cookie|cookie|x-api-key)[ \t]{0,8}[:=][^\n]*/gi,
    `$1: ${REDACTED}`,
  ],
  [/(\bBearer\s{1,8})[A-Za-z0-9\-._~+/]+=*/gi, `$1${REDACTED}`],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, REDACTED],
  // Starts only where a base64url run starts: `eyJ-eyJ-…` would otherwise rescan the run per `-`.
  [/(^|[^\w-])eyJ[\w-]+\.[\w-]+\.[\w-]+/g, `$1${REDACTED}`],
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

function redactPlainText(text: string): string {
  let out = text
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement)
  // JSON fields keep `"code": "E_X"` (credential names only); query pairs also scrub `code=`.
  out = redactJson(redactHtml(out)).replace(QUERY_PAIR, (pair, before: string, name: string) =>
    isSensitiveParamName(name) ? `${before}${name}=${REDACTED}` : pair,
  )
  out = redactProse(out).replace(HEX_RUN, REDACTED)
  return out.replace(BASE64_RUN, (run) => (looksRandom(run) ? REDACTED : run))
}

// A run of percent-encoded, unreserved and `+` characters (group 2; group 1 is the character
// before it, a stray `%` included, so a run is never rescanned). One holding an encoded quote may
// be URL-encoded JSON.
const ENCODED_RUN = /(^|[^\w.~!*'()+-])((?:%[0-9A-Fa-f]{2}|[\w.~!*'()+-])+)/g
const ENCODED_QUOTE = /%22/i
const PLUS = /\+/g
const ENCODED_SPACE = /%20/g

/**
 * URL-encoded JSON in free text (`state=%7B%22token%22…`): each run holding an encoded quote is
 * decoded (`+` as a space, as in a form body), redacted once (never decoded again: nested
 * encodings would cost quadratic time) and re-encoded, with `+` for a space if the run used it; a
 * run with nothing to redact, or that does not decode, is kept as written.
 */
function redactEncoded(text: string): string {
  return text.replace(ENCODED_RUN, (run, before: string, encoded: string) => {
    if (!ENCODED_QUOTE.test(encoded)) return run
    const form = encoded.includes('+')
    let decoded: string
    try {
      decoded = decodeURIComponent(form ? encoded.replace(PLUS, ' ') : encoded)
    } catch {
      return run
    }
    const clean = redactPlainText(decoded)
    if (clean === decoded) return run
    const reencoded = encodeURIComponent(clean)
    return `${before}${form ? reencoded.replace(ENCODED_SPACE, '+') : reencoded}`
  })
}

function redactText(text: string): string {
  return redactEscapedHtml(redactPlainText(redactEncoded(text)))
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
