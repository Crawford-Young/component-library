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
//
// The normalizer (#596) reads text the way a person reads it after decoding. In one pass it
// decodes `%XX`, `\uXXXX` and JSON string escapes at any nesting level (a backslash run before a
// character is one unit; the run of 2^L - 1 before a `"` gives its JSON level), and it reads
// CR / CRLF / tab / whitespace around a `:` or `=` as a gap. On the decoded text it finds
// credential names in JSON keys, headers, form and query names, prose, URL userinfo and HTML
// `value` / `content` attributes. Each decoded character keeps the source span it came from (the
// offset map, `Reading.from` / `to`), so a match hides whole source units and an escaped key keeps
// its spelling. A JSON document stays valid: its strings are read one by one, and where a reading
// of the text would break it, the tokens that reading touched are hidden whole.
// It runs twice: before the regex passes (header names, and names an escape hides from them) and
// after them, on their output (every credential name). It only adds markers; hiding more than
// needed is accepted, a leak is not. `redactText` also runs the regex passes alone on the raw
// text, as 0.51.1 had them, and every pass tracks the source span each character it keeps shows,
// so any character the normalized reading keeps that the regex passes alone hide becomes a marker
// too: the result never hides less than 0.51.1's passes do. A header written as a
// `[name, value]` tuple (`[["x-api-key","S3CRET"]]`, fetch's array form of `headers`) loses its
// value's string content as well, read as written at any JSON escape level (`tupleEdits`).
// Out of scope (read only as written): text encoded twice (`%2522`); a name and value split only
// by an escaped space (`token\\ S3CRET`); a credential name split by whitespace
// (`pass\u0009word`); token shapes (JWT, base64, `SECRET_PATTERNS`) written with escapes; a value
// under an escaped name ends at a decoded space (`pass\u0077ord=my%20S3CRET`: `S3CRET` is kept);
// an escaped name in prose with no `:` or `=` (`the pass\u0077ord is S3CRET`); a form `+`
// before the separator (`password+=+S3CRET`); whitespace percent-encoded as multi-byte UTF-8
// (`password%C2%A0%3AS3CRET`) or outside JS `\s` (U+0085); an escape letter right before
// `Bearer` (`\tBearer S3CRET`); a second word of a non-header prose value (`token: Basic S3CRET`);
// more than 16 whitespace characters between a name and its separator or between the
// separator and its value (a bound that keeps the scan linear); and in a header tuple, a name
// written with escapes (`["x-api-k\u0065y", …]`) or URL-encoded, a value that is no string, an
// array with a third element, and the part of a value after a quote of its own kind it holds
// unescaped (`['x-api-key','S3CRET'x']` keeps `x`).

export const REDACTED = '[redacted]'

const UNPARSEABLE_URL = '[unparseable url]'
// Fallback origin for resolving relative URLs; only the path and query are ever kept.
const DEFAULT_BASE = 'http://localhost'

// Text past this many characters is dropped unscanned and counted as truncated. Redaction runs on
// the main thread inside every patched console.warn/error, so its time is linear in its input,
// repeated names included: the `redactSecrets — linear time` tests time the known slow shapes at
// two sizes and fail when the larger costs more than linear growth allows. At most 7,900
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
// What ends a JSON scalar value after its key.
const SCALAR_END = ',}]'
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

// How a container's strings a level deeper are read (#595): both ways (`deeper`), except while
// main's passes run for the floor `redactText` keeps, which read them as text, as 0.51.1 did.
// `disagreed` records whether the two reads ended a container differently since `patternPasses`
// started, so a run of main's passes where they never did is also the deeper run. Redaction is
// synchronous: only `patternPasses` sets this, and it restores `deeper` (in a `finally`) before
// it returns or throws.
const containerScan = { deeper: true, disagreed: false }

// Whether three shapes main read short are read further (`on`): a credential name that is itself
// a prose value (`token: pwd = S3CRET`, #512: its value too, and in the normalized pass a value
// after `is`, `token: pwd is S3CRET`) and a prose value that runs into the next JSON string
// (`["token:", "x S3CRET"]`, #513: that string whole). `met` records whether a reading came
// across one, so `redactText` reads a text again with them on only then. Only `chainedReading`
// sets `on`, restoring it (in a `finally`) before it returns or throws; `redactText` clears `met`.
const chainScan = { on: false, met: false }

/** Whether to read a shape #512 or #513 names further than main did (`chainScan`). */
function readsChains(): boolean {
  chainScan.met = true
  return chainScan.on
}

/**
 * End of the object or array opening at `start`, whose strings are at escape `level`; brackets
 * in strings don't count, and a lower-level quote (the string around it closed) ends it. A
 * `json` value is a prose value in a string of a JSON document, so its first level-0 quote closes
 * that string and ends it too. A string a level deeper is read as text, or (`containerScan.deeper`)
 * both as text and as one string, its brackets no container's; the container then goes on to the
 * later end, hiding more where the two disagree.
 */
function scanContainer(text: string, start: number, level: number, json = false): number {
  const asText = scanBrackets(text, start, level, json, false)
  const skipped = scanBrackets(text, start, level, json, true)
  if (skipped <= asText) return asText
  containerScan.disagreed = true
  return containerScan.deeper ? skipped : asText
}

/** `scanContainer`'s scan, with strings deeper than `level` skipped whole or read through. */
function scanBrackets(
  text: string,
  start: number,
  level: number,
  json: boolean,
  skipDeeper: boolean,
): number {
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
      if (found === level && json) return i
      if (found === level || skipDeeper) {
        i = scanString(text, i, found)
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

// --- Tracked text: which source characters a result still shows --------------------------------
//
// Every pass returns its replacements as edits on its input, and `apply` carries, for each
// character of the result, the source span it shows. `redactText` uses that to hide every source
// character either of its two readings hides (#596), so its result never hides less than main's
// passes do on the raw text.

/** A range of a pass's input to replace; with `shows`, the new text still shows that range. */
interface Edit {
  readonly start: number
  readonly end: number
  readonly text: string
  readonly shows?: boolean
}

/** Text with, for each character, the source span [from, to) it shows; -1 where it shows none. */
interface Tracked {
  readonly text: string
  readonly from: Int32Array
  readonly to: Int32Array
}

/** `text` as its own source: each character shows itself. */
function source(text: string): Tracked {
  const from = new Int32Array(text.length)
  const to = new Int32Array(text.length)
  for (let i = 0; i < text.length; i += 1) {
    from[i] = i
    to[i] = i + 1
  }
  return { text, from, to }
}

/** `text` with `edits` (sorted by start, disjoint) applied. */
function splice(text: string, edits: readonly Edit[]): string {
  let out = ''
  let last = 0
  for (const edit of edits) {
    out += text.slice(last, edit.start) + edit.text
    last = edit.end
  }
  return out + text.slice(last)
}

/**
 * `input` with `edits` (sorted by start, disjoint) applied: text between them keeps its spans, and
 * an edit's characters show nothing, or with `shows` whatever its range showed. Only
 * `reencodedEdits` writes `shows`, over the units of one character that a marker never holds
 * (every marker is written as it would be re-encoded), so the range's spans run from its first
 * character's start to its last one's end.
 */
function apply(input: Tracked, edits: readonly Edit[]): Tracked {
  if (edits.length === 0) return input
  let length = input.text.length
  for (const edit of edits) length += edit.text.length - (edit.end - edit.start)
  const from = new Int32Array(length)
  const to = new Int32Array(length)
  let out = 0
  let last = 0
  const keep = (end: number): void => {
    from.set(input.from.subarray(last, end), out)
    to.set(input.to.subarray(last, end), out)
    out += end - last
  }
  for (const edit of edits) {
    keep(edit.start)
    from.fill(edit.shows === true ? input.from[edit.start] : -1, out, out + edit.text.length)
    to.fill(edit.shows === true ? input.to[edit.end - 1] : -1, out, out + edit.text.length)
    out += edit.text.length
    last = edit.end
  }
  keep(input.text.length)
  return { text: splice(input.text, edits), from, to }
}

/** Every credential-named key loses its whole value, whatever its type, nesting or level. */
function jsonKeyEdits(text: string): Edit[] {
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
    // A quote of this level: the close run less any escaped backslashes ending the name.
    const quote = `${BACKSLASH.repeat(2 ** level - 1)}"`
    edits.push({ start: valueStart, end, text: `${quote}${REDACTED}${quote}` })
    JSON_KEY.lastIndex = end
  }
  return edits
}

// --- HTML: `<input name="password" value="…">` ------------------------------------------------

// A start tag, read to the next `<`, since a quoted value can hold `>` (over-reaching only widens
// a credential-named tag); matches never overlap, so nothing is rescanned.
const HTML_TAG = /<[a-z][^<]*/gi
const HTML_NAME_ATTR = /\b(?:name|type|id)[ \t]{0,8}=[ \t]{0,8}(["'])([^"'<>]{1,128})\1/gi
// Groups: the attribute up to its opening quote, the quote, the value, the closing quote if any.
// In a tag that may sit in a JSON string, a single-quoted value also stops at a double quote: that
// is the JSON string around the markup closing (`{"html":"<input name='pw' value='abc"}`), so the
// value never takes the JSON with it.
const HTML_VALUE_ATTR =
  /(\b(?:value|content)[ \t]{0,8}=[ \t]{0,8})(?:(")([^"<]*)("?)|(')([^'"<]*)('?))/gi
// The same in a tag shown to be in no JSON string, where values run to their own closing quote.
const BARE_HTML_VALUE_ATTR =
  /(\b(?:value|content)[ \t]{0,8}=[ \t]{0,8})(?:(")([^"<]*)("?)|(')([^'<]*)('?))/gi
const LINE_BREAK = /[\r\n]/
// What can follow a JSON string's closing quote: `value=","n":1}` is the string around the markup
// closing right after `value=`, not a value, so in a tag that may sit in a JSON string a
// double-quoted value starting so is left as is.
const AFTER_JSON_STRING = /[,:\]}]/
// Any attribute in unescaped double quotes. In JSON a quote after `=` can only close a string, so
// its value would be the gap before the next string.
const DOUBLE_QUOTED_ATTR = /[\w-][ \t]{0,8}=[ \t]{0,8}"([^"]*)"/g
// What can sit between a JSON string's closing quote and the next string's opening one. Numbers
// are read loosely, as their characters, so the alternatives never overlap.
const JSON_GAP = /^[ \t\r\n]*[,:\]}](?:[ \t\r\n,:[\]{}0-9.eE+-]|true|false|null)*$/

/**
 * How much of an unclosed value to hide: up to its line end, less a backslash run right before
 * the quote it stops at (that run escapes the quote of the JSON string around the markup).
 */
function unclosedValueEnd(value: string): number {
  const lineEnd = value.search(LINE_BREAK)
  if (lineEnd !== -1) return lineEnd
  let end = value.length
  while (value.charAt(end - 1) === BACKSLASH) end -= 1
  return end
}

/**
 * How much of a quoted HTML value to redact, or undefined to keep it: one holding only spaces, or,
 * unless the tag is `bare` (in no JSON string), a double-quoted one whose opening quote may close a
 * JSON string. A value with no closing quote is redacted only as far as `unclosedValueEnd`.
 */
function htmlValueEnd(
  quote: string,
  value: string,
  close: string,
  bare: boolean,
): number | undefined {
  if (!bare && quote === QUOTE && AFTER_JSON_STRING.test(value.charAt(skipSpace(value, 0)))) {
    return undefined
  }
  const end = close === '' ? unclosedValueEnd(value) : value.length
  return value.slice(0, end).trim() === '' ? undefined : end
}

/**
 * Whether `tag` is in no JSON string: some attribute in unescaped double quotes holds more than a
 * JSON gap (a double-quoted credential name always does), which no valid JSON allows.
 */
function isBareTag(tag: string): boolean {
  for (const attr of tag.matchAll(DOUBLE_QUOTED_ATTR)) if (!JSON_GAP.test(attr[1])) return true
  return false
}

/** Quoted `value` / `content` attributes of a tag whose `name`, `type` or `id` is a credential. */
function htmlEdits(text: string): Edit[] {
  const edits: Edit[] = []
  for (const tag of text.matchAll(HTML_TAG)) {
    const [markup] = tag
    if (![...markup.matchAll(HTML_NAME_ATTR)].some((attr) => isCredentialName(attr[2]))) continue
    const bare = isBareTag(markup)
    for (const attr of markup.matchAll(bare ? BARE_HTML_VALUE_ATTR : HTML_VALUE_ATTR)) {
      const [, prefix, doubleOpen, doubleValue, doubleClose, singleOpen, singleValue, singleClose] =
        attr
      const [quote, value, close] =
        doubleOpen === undefined
          ? [singleOpen, singleValue, singleClose]
          : [doubleOpen, doubleValue, doubleClose]
      const end = htmlValueEnd(quote, value, close, bare)
      if (end === undefined) continue
      const start = tag.index + attr.index + prefix.length + quote.length
      edits.push({ start, end: start + end, text: REDACTED })
    }
  }
  return edits
}

// --- Prose: `name: value`, `name = value`, `name is value`, `name value` ------------------------

// A name ending in one of these is a credential before any separator, a bare space included
// (over-redaction like `token expired` is accepted).
const PROSE_SUFFIX =
  /(?:password|passwd|passphrase|token|secret|api[_-]?key|sid|pwd|jwt|otp|cookie|signature)s?$/i
// More characters than PROSE_SUFFIX's longest match (`passphrases`, 11).
const PROSE_SUFFIX_SPAN = 16
// Group 1 is the character before the name (empty at the start), so a name always starts a run;
// group 3 is a quote closing the name and group 4 the `:` or `=` separator.
const PROSE_NAME =
  /(^|[^\w-])([\w-]+)(['"]?)(?:[ \t]{0,8}([:=])[ \t]{0,8}|[ \t]{1,8}(?:is[ \t]{1,8})?)/g
// PROSE_NAME read only where it starts (`chainedName`).
const PROSE_NAME_AT = new RegExp(PROSE_NAME.source, 'y')
const PROSE_VALUE_STOP = /[\s,;&'"}\])]/
// A value replaced as a JSON string, where the JSON around it needs one.
const JSON_REDACTED = `"${REDACTED}"`

/** Where a credential value lies in the text, and whether it is replaced as a JSON string. */
interface ProseValue {
  readonly start: number
  readonly end: number
  readonly json: boolean
}

/**
 * Names that are credentials only before `:` or `=` (`x-auth: …`, `clientSecretValue = …`), so
 * `unique key prop` stays; a credential suffix counts before a bare space too.
 */
function isProseCredential(name: string, assigned: boolean): boolean {
  return PROSE_SUFFIX.test(name) || (assigned && isCredentialName(name))
}

/**
 * Whether a PROSE_NAME match names a value: a credential name, and not a quoted word followed by
 * another word (`the "password" field`).
 */
function namesValue(match: RegExpExecArray): boolean {
  // Group 4 is the `:` or `=` separator; it is absent for `name value` and `name is value`.
  const assigned = match[4] !== undefined
  return (match[3] === '' || assigned) && isProseCredential(match[2], assigned)
}

/**
 * Whether the word `value` read after a credential name is itself one, with a separator after it
 * (`token: pwd = S3CRET`, `token = pwd: S3CRET`, #512): its own value is then read too. The word
 * is hidden either way, so a secret that ends in a credential suffix (`S3CRETxapikey is`) is never
 * kept as a name. Its separator ends past the word: `token:pwd:S3CRET` is one word, hidden whole.
 */
function chainedName(text: string, value: ProseValue): boolean {
  if (value.json) return false
  PROSE_NAME_AT.lastIndex = value.start - 1
  const match = PROSE_NAME_AT.exec(text)
  return match !== null && match.index + match[0].length > value.end && namesValue(match)
}

/**
 * Whether the quote right before `start` closes a JSON string: what follows it up to the next quote
 * could sit between two JSON strings (`JSON_GAP`), or is blank to the text end. Every closing quote
 * in valid JSON passes; a quote opening a prose value (`token: "abc"`) does not.
 */
function closesJsonString(text: string, start: number): boolean {
  const next = text.indexOf(QUOTE, start)
  if (next === -1) return skipSpace(text, start) === text.length || JSON_GAP.test(text.slice(start))
  return JSON_GAP.test(text.slice(start, next))
}

/**
 * The value named by a credential word that ends a JSON string whose closing quote is right
 * before `start`: the key's value after `:`, or the next array element after `,`; -1 when the
 * string is followed by `]`, `}`, the text end or the next key.
 */
function valueAfterJsonString(text: string, start: number): number {
  const separator = skipSpace(text, start)
  const char = text.charAt(separator)
  if (char !== ':' && char !== ',') return -1
  const value = skipSpace(text, separator + 1)
  if (char === ',' && text.charAt(value) === QUOTE) {
    if (text.charAt(skipSpace(text, scanString(text, value, 0))) === ':') return -1
  }
  return value
}

/**
 * End of the prose value at `start`: quoted (to its quote or line end; an escaped quote inside a
 * JSON string to its closing quote of the same level), bracketed, or a word. A word ends before an
 * escaped quote, so the backslash closing a JSON string stays; other backslashes are part of it.
 * A single-quoted or bracketed value also ends at a quote that closes a JSON string: in valid JSON
 * the value is inside that string, so what follows the quote is the rest of the JSON.
 */
function proseValueEnd(text: string, start: number, json: boolean): number {
  const first = text.charAt(start)
  if (first === '{' || first === '[') return scanContainer(text, start, 0, json)
  if (first === '"' || first === "'") {
    let run = 0
    for (let i = start + 1; i < text.length; i += 1) {
      const char = text.charAt(i)
      if (char === first) return i + 1
      if (char === NEWLINE) return i
      // In a JSON document, the first unescaped double quote closes the string the value is in.
      if (json && char === QUOTE && run % 2 === 0) return i
      run = char === BACKSLASH ? run + 1 : 0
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

/**
 * The JSON value at `start` (-1: none), replaced whole as a JSON string, when what follows it can
 * follow a JSON value; undefined otherwise, or when an earlier pass already redacted it.
 */
function jsonProseValue(text: string, start: number): ProseValue | undefined {
  if (start === -1 || text.startsWith(JSON_REDACTED, start)) return undefined
  const end = jsonValueEnd(text, start, 0)
  if (end === start || !closesJsonString(text, end)) return undefined
  return { start, end, json: true }
}

/**
 * The values of a credential name ending at `start`, in order. A credential word ending a JSON
 * string (`["token:", 1]`) names the JSON key value or array element after it, if any; the quote
 * closing the string is part of no value. A name closing a JSON key (`{"basid": 1}`, the `key`
 * shape) names its JSON value. A single-quoted or bracketed value left open at the end of its JSON
 * string (`{"pwd is '[": "abc"}`) ends there and goes on as the JSON value after that string. A
 * value that isn't JSON is read as prose.
 */
function valuesInJson(text: string, start: number, key: boolean): ProseValue[] {
  const values: ProseValue[] = []
  if (key) {
    const value = jsonProseValue(text, start)
    if (value !== undefined) return [value]
  } else if (text.charAt(start) === QUOTE && closesJsonString(text, start + 1)) {
    const value = jsonProseValue(text, valueAfterJsonString(text, start + 1))
    return value === undefined ? values : [value]
  }
  const end = proseValueEnd(text, start, true)
  if (end === start) return values
  values.push({ start, end, json: false })
  const first = text.charAt(start)
  const open = first === "'" || first === '{' || first === '['
  if (!open || text.charAt(end) !== QUOTE) return values
  const value = jsonProseValue(text, valueAfterJsonString(text, end + 1))
  if (value !== undefined) values.push(value)
  return values
}

/** Whether `text` is one whole JSON document. */
function isJson(text: string): boolean {
  try {
    JSON.parse(text)
    return true
  } catch {
    return false
  }
}

/** The value of a credential name ending at `start` read as prose: none or one. */
function valuesAsProse(text: string, start: number): ProseValue[] {
  const end = proseValueEnd(text, start, false)
  return end === start ? [] : [{ start, end, json: false }]
}

/**
 * The values one prose pass replaces, in order; `json` reads them as being in the strings of a
 * JSON document.
 */
function proseValues(text: string, json: boolean): ProseValue[] {
  const values: ProseValue[] = []
  PROSE_NAME.lastIndex = 0
  for (let match = PROSE_NAME.exec(text); match; match = PROSE_NAME.exec(text)) {
    const start = match.index + match[0].length
    // Resume on the separator's last character (never a name character), not past the value:
    // until this match hides a value, that value is unread text that may be the next name (`the
    // password is x`, `field: token: x`), and skipping it would show that name's value. Only a
    // value this pass hides is skipped (below), since nothing in it is shown.
    PROSE_NAME.lastIndex = start - 1
    // An earlier pass's `[redacted]`, bare or in (escaped) quotes, is left as it is.
    const opener = start + backslashRun(text, start)
    const quoted = text.charAt(opener) === '"' || text.charAt(opener) === "'"
    if (text.startsWith(REDACTED, quoted ? opener + 1 : start)) continue
    if (!namesValue(match)) continue
    // A double quote then `:` after the name closes a JSON key.
    const found = json
      ? valuesInJson(text, start, match[3] === QUOTE && match[4] === ':')
      : valuesAsProse(text, start)
    for (const value of found) {
      values.push(value)
      PROSE_NAME.lastIndex = value.end
    }
    // A value that is itself a name is read on from as one, its own value after it (#512).
    const last = found.at(-1)
    if (last !== undefined && chainedName(text, last) && readsChains()) {
      PROSE_NAME.lastIndex = last.start - 1
    }
  }
  return values
}

/**
 * Edits replacing each value, as a JSON string where it is one; a value starting inside the one
 * before it is already gone.
 */
function valueEdits(values: readonly ProseValue[]): Edit[] {
  const edits: Edit[] = []
  let last = 0
  for (const value of values) {
    if (value.start < last) continue
    edits.push({ start: value.start, end: value.end, text: value.json ? JSON_REDACTED : REDACTED })
    last = value.end
  }
  return edits
}

const JSON_PUNCTUATION = `${JSON_SPACE}{}[],:`

/** The strings and scalars of the JSON document `text`, in order, each as a JSON value. */
function jsonTokens(text: string): ProseValue[] {
  const tokens: ProseValue[] = []
  let i = 0
  while (i < text.length) {
    if (JSON_PUNCTUATION.includes(text.charAt(i))) i += 1
    else {
      const end = jsonValueEnd(text, i, 0)
      tokens.push({ start: i, end, json: true })
      i = end
    }
  }
  return tokens
}

/** The tokens (in order) that overlap one of the ranges (in order, disjoint). */
function overlapping(tokens: readonly ProseValue[], ranges: readonly ProseValue[]): ProseValue[] {
  const hit: ProseValue[] = []
  let r = 0
  for (const token of tokens) {
    while (r < ranges.length && ranges[r].end <= token.start) r += 1
    if (r < ranges.length && ranges[r].start < token.end) hit.push(token)
  }
  return hit
}

/**
 * Whether one of `values` (in order, disjoint) runs from before a JSON string (`tokens`, in order)
 * into it and stops inside, so the rest of that string stays shown: `["token:", "x S3CRET"]` read
 * as prose hides only `", "x` (#513). A scalar is never entered part way: a prose value that
 * starts outside a string starts at its closing quote, so it is a quoted value running to the
 * next quote.
 */
function runsIntoString(tokens: readonly ProseValue[], values: readonly ProseValue[]): boolean {
  let t = 0
  for (const value of values) {
    while (t < tokens.length && tokens[t].end <= value.end) t += 1
    const token = tokens.at(t)
    if (token !== undefined && value.start <= token.start && token.start < value.end) {
      if (value.end < token.end - 1) return true
    }
  }
  return false
}

/**
 * Prose values read as prose throughout. A JSON document that reading would leave invalid, or
 * where it stops inside a JSON string it ran into (`runsIntoString`), loses every string or scalar
 * (keys too) the prose reading touched, whole, as `"[redacted]"`, so it hides at least as much and
 * stays valid; elsewhere its values are read inside its JSON strings. Both lists are sorted, so
 * the sort only merges two runs; a JSON-aware value starting where a hidden token does is that
 * same token (a container value starts at its bracket).
 */
function proseEdits(text: string): Edit[] {
  const prose = proseValues(text, false)
  const read = valueEdits(prose)
  if (read.length === 0 || !isJson(text)) return read
  const tokens = jsonTokens(text)
  const valid = isJson(splice(text, read))
  if (valid && !(runsIntoString(tokens, prose) && readsChains())) return read
  const hidden = overlapping(tokens, prose)
  return valueEdits([...hidden, ...proseValues(text, true)].sort((a, b) => a.start - b.start))
}

// --- Token shapes and query pairs -------------------------------------------------------------

// A credential header line: everything after the separator to the end of the line. Group 1 is the
// header name. It starts at a word boundary or right after a one-letter or `\u` escape
// (`x\nCookie:`, `x\u000aCookie:`, where the escape leaves no boundary, #529, #556), and the space
// before its separator may be written as a JSON escape at any level (`\t`, `\u0009`, `\u0020`, or
// `\\t` one level down: #526, #532, #557).
// The gap it reads before the separator: up to HEADER_GAP_MAX of these characters (regex class
// source), each also as such an escape. The normalizer's line-name gate (`ODD_GAP`, `LONG_GAP`)
// is built from the same two, so it reads exactly the gaps this does not.
const HEADER_GAP_CHARS = String.raw` \t`
const HEADER_GAP_MAX = 8
const HEADER_LINE = new RegExp(
  String.raw`(?:\b|(?<=\\(?:[bfnrt]|u[0-9a-f]{4})))(proxy-authorization|authorization|set-cookie|cookie|x-api-key)(?:[${HEADER_GAP_CHARS}]|\\+t|\\+u00(?:09|20)){0,${HEADER_GAP_MAX}}[:=][^\n]*`,
  'gi',
)

/**
 * Where the value of a JSON key whose closing quote ends right before `start` begins; -1 when that
 * quote closes no key.
 */
function keyValueStart(text: string, start: number): number {
  const colon = skipSpace(text, start)
  return text.charAt(colon) === ':' ? skipSpace(text, colon + 1) : -1
}

/**
 * Where a header line starting at `start` and ending at `end` (its line end) stops hiding: at `end`,
 * unless a JSON key on the line from the header on (a quote, then a colon) has a value running past
 * it, read at that quote's escape level; then at that value's end. The key pass can't find a key
 * the line took, so its value would stay shown (#530). Each value is read once and skipped.
 */
function headerLineEnd(text: string, start: number, end: number): number {
  let i = start
  while (i < end) {
    const value = text.charAt(i) === QUOTE ? keyValueStart(text, i + 1) : -1
    if (value === -1) i += 1
    else {
      const valueEnd = jsonValueEnd(text, value, quoteLevel(backslashesBefore(text, i)))
      if (valueEnd > end) return valueEnd
      i = Math.max(i + 1, valueEnd)
    }
  }
  return end
}

/**
 * Credential header lines outside a JSON document, redacted to their line end, or past it to the
 * end of a key's value that starts on the line (`headerLineEnd`); a header in that value is gone.
 */
function headerLineEdits(text: string): Edit[] {
  const edits: Edit[] = []
  let last = 0
  for (const line of text.matchAll(HEADER_LINE)) {
    const start = line.index
    if (start < last) continue
    last = headerLineEnd(text, start, start + line[0].length)
    edits.push({ start: start + line[1].length, end: last, text: `: ${REDACTED}` })
  }
  return edits
}

/**
 * Credential header lines, redacted to their line end. In a JSON document (`json`) a header starts
 * inside a string (no JSON token outside one holds its name) and its line runs past that string's
 * closing quote, so the string is closed right after `name: [redacted]` and every later string or
 * scalar on the line becomes `"[redacted]"`: it hides as much and stays valid (#518). A key there
 * (the header's own string too) loses its value whole, as `"[redacted]"`, however many lines it
 * spans, since the key pass can't find a key once it is hidden (#530, #531); a header in that value
 * is already gone. A header follows no backslash in valid JSON but that of a whole one-letter or
 * `\u` escape (`\a`, `\c`, `\p`, `\s`, `\x` are no escapes), so its string never ends in a cut
 * escape.
 */
function headerEdits(text: string, json: boolean): Edit[] {
  if (!json) return headerLineEdits(text)
  const lines = [...text.matchAll(HEADER_LINE)]
  if (lines.length === 0) return []
  const tokens = jsonTokens(text)
  const edits: Edit[] = []
  let last = 0
  let t = 0
  for (const line of lines) {
    const start = line.index
    if (start < last) continue
    const end = start + line[0].length
    // The string the header starts in, then each token after it up to the line end; a key's
    // value goes whole.
    while (tokens[t].end <= start) t += 1
    last = tokens[t].end
    edits.push({ start: start + line[1].length, end: last, text: `: ${REDACTED}${QUOTE}` })
    for (t += 1; ; t += 1) {
      const value = keyValueStart(text, last)
      if (value !== -1) {
        last = jsonValueEnd(text, value, 0)
        edits.push({ start: value, end: last, text: JSON_REDACTED })
        while (t < tokens.length && tokens[t].start < last) t += 1
      }
      if (t === tokens.length || tokens[t].start >= end) break
      edits.push({ start: tokens[t].start, end: tokens[t].end, text: JSON_REDACTED })
      last = tokens[t].end
    }
  }
  return edits
}

// Each pattern's group 1, when it has one, stays; the rest of a match is redacted.
const SECRET_PATTERNS: readonly RegExp[] = [
  /(\bBearer\s{1,8})[A-Za-z0-9\-._~+/]+=*/gi,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g,
  // Starts only where a base64url run starts: `eyJ-eyJ-…` would otherwise rescan the run per `-`.
  /(^|[^\w-])eyJ[\w-]+\.[\w-]+\.[\w-]+/g,
]

/** Each `pattern` match redacted, but for its group 1 (`SECRET_PATTERNS`). */
function secretEdits(text: string, pattern: RegExp): Edit[] {
  return [...text.matchAll(pattern)].map((match) => ({
    start: match.index + (match[1] ?? '').length,
    end: match.index + match[0].length,
    text: REDACTED,
  }))
}

// A query-style pair; group 1 is the character before the name, so a name always starts a run.
// The value ends before an escaped quote (a backslash run only counts with no quote after it), so
// a pair inside a JSON string keeps the backslash that closes the string.
const QUERY_PAIR = /(^|[^\w.[\]%-])([\w.[\]%-]+)=(?:[^&\s"'#;\\]|\\+(?![\\"]))+/g
// One hex digit, and a `%XX` escape of a UTF-8 continuation byte (80-BF).
const HEX_DIGIT = '[0-9A-Fa-f]'
const CONTINUATION = `%[89ABab]${HEX_DIGIT}`
// The bytes of a valid UTF-8 character before its last byte, a continuation byte: a lead C2-DF,
// E0-EF or F0-F4 and the continuation bytes after it, the second one in the range its lead allows
// (A0-BF after E0, 80-9F after ED, 90-BF after F0, 80-8F after F4).
const UTF8_HEAD = [
  `%(?:[Cc][2-9A-Fa-f]|[Dd]${HEX_DIGIT})`,
  `%(?:[Ee]0%[ABab]${HEX_DIGIT}|[Ee][1-9A-Ca-cEeFf]${CONTINUATION}|[Ee][Dd]%[89]${HEX_DIGIT})`,
  `%(?:[Ff]0%[9ABab]${HEX_DIGIT}|[Ff][1-3]${CONTINUATION}|[Ff]4%8${HEX_DIGIT})${CONTINUATION}`,
].join('|')
// Hex and base64 runs take the backslash run before them (group 1), matched only from its start
// so a long run is never rescanned; the token run after it is matched as it was without it. A run
// that starts in a `%XX` escape also takes its `%` and the `%5C` run before it (group 2, matched
// only from the start of that run), so the marker never leaves a bare `%` or a backslash escaping
// it (#542). When that escape is the last byte of a UTF-8 character, group 2 takes the escapes of
// the character's earlier bytes too (at most three), so the text left still decodes (#546).
const RUN_PREFIX = String.raw`(?<!\\)(\\*)(?:(?<!%5[Cc])((?:%5[Cc])*(?:(?:${UTF8_HEAD})(?=${CONTINUATION}))?%)(?=${HEX_DIGIT}{2}))?`
// A hex run takes the base64 tail after it (a `+` or `-` and the run of base64 characters after
// it) and its `=` padding, as the base64 pass would: after a `\b` or `\f` escape, whose letter is a
// hex digit, the hex pass reads the run first, and the tail left beside the marker was part of
// the secret (#534). A tail holding a name stays (`keptTail`).
const HEX_RUN = new RegExp(
  String.raw`${RUN_PREFIX}\b[0-9a-f]{32,}\b(?:[+-][A-Za-z0-9+_-]*)?={0,2}`,
  'gi',
)
// In a decoded form run a space was a `+` (or `%20`): the tail may start at one and go on across
// them, as the base64 pass reads the run as written (#535). It ends on a tail character, so a `+`
// after it stays a space beside the marker, where it parts the run from a name or `=` after it.
const FORM_HEX_RUN = new RegExp(
  String.raw`${RUN_PREFIX}\b[0-9a-f]{32,}\b(?:[ +-][A-Za-z0-9 +_-]*[A-Za-z0-9+_-])?={0,2}`,
  'gi',
)
// A hex run as the hex pass read it before #534, with no tail.
const HEX_DIGITS = /\b[0-9a-f]{32,}\b/gi
// Long runs of base64/base64url characters that mix digits and both letter cases: random-looking
// enough to be a key, unlike a long word or a kebab-case path segment.
const BASE64_RUN = new RegExp(`${RUN_PREFIX}[A-Za-z0-9+_-]{32,}={0,2}`, 'g')
// Where a hex run's tail starts: hex digits and the escape before them hold no space, `+` or `-`.
const TAIL_START = /[ +-]/
// Every word some pass reads a credential by, anywhere in a tail: the credential words and name
// parts (`pass` for `password`, `sig` for `signature`, `auth`, `key`), the prose suffixes (`pwd`,
// `sid`, `jwt`, `otp`), `code`, `Bearer`, and the HTML attributes a tag's value is found by. Over-
// matching only keeps a tail visible, as every tail was before #534.
const TAIL_NAME =
  /token|secret|pass|credential|sig|session|cookie|csrf|xsrf|key|auth|sid|pwd|jwt|otp|code|bearer|name|type|id|value|content/i

/** Whether a hex run's `tail` (from its `+` or `-`) holds a word some pass reads a credential by. */
const namesSomething = (tail: string): boolean => TAIL_NAME.test(tail)

/**
 * The end of a hex run that stays: its tail (from its first space, `+` or `-`, padding included)
 * when it holds a name (`namesSomething`), else nothing. Such a tail is read as before #534: a
 * name can be the key of a value after it (`<hex>+password=…`), or be read by a pass over the text
 * around an encoded run (`%22<hex>-xsid hunter2`), and the marker would leave that value without
 * its name. A hex run inside a kept tail is still hidden on its own (`<hex>-session-<hex>`).
 */
function keptTail(run: string): string {
  const start = run.search(TAIL_START)
  return start === -1 || !namesSomething(run.slice(start)) ? '' : run.slice(start)
}

const looksRandom = (run: string): boolean =>
  /[0-9]/.test(run) && /[a-z]/.test(run) && /[A-Z]/.test(run)
// A one-letter JSON escape (`\n`, `\t`, `\r`, `\b`, `\f`).
const ESCAPE_LETTER = /^[bfnrt]/

/**
 * How much of a matched run stays before its redaction. In captured JSON (`json`) an odd backslash
 * run before an escape letter is the text's own escape, a control character and never part of a
 * token, so it stays. Any other run goes with the token: it is a literal backslash (outside JSON
 * the letter after one starts the token, as main hid it), a `\u` escape whose digits are in the
 * run, or an escape a JSON level down, and on its own it would escape the `[` of the redaction.
 */
function runKept(match: string, slashes: string, json: boolean): number {
  const escape = json && slashes.length % 2 === 1 && ESCAPE_LETTER.test(match.slice(slashes.length))
  return escape ? slashes.length + 1 : 0
}

/**
 * Redacts each `pattern` run (group 1 its backslashes, group 2 a `%XX` escape it starts in) that
 * `secret` accepts, but for the end of it that `kept` returns, whose hex runs are hidden on their
 * own; the `%XX` escape goes with a redacted run (#542). Backslash escapes count only
 * when the captured text was JSON (`captured`) too: an earlier pass that replaces the invalid part
 * of a document leaves JSON whose backslashes were literal as captured, so the letter after one
 * still starts the token. Whether `input` is JSON is read once per pass, so the pass stays linear.
 * In a JSON document a number holding a run is replaced whole, as `"[redacted]"`: a run is only
 * part of a number (`-`, `1.`, `E+5` around it), and those parts left beside the marker would not
 * be JSON (#520). Runs in strings are replaced as before.
 */
function redactRuns(
  input: Tracked,
  pattern: RegExp,
  secret: (run: string) => boolean,
  captured: boolean,
  kept: (run: string) => string = () => '',
): Tracked {
  const json = captured && isJson(input.text)
  const runEdits = (text: string): Edit[] => {
    const edits: Edit[] = []
    for (const found of text.matchAll(pattern)) {
      const [match, slashes] = found
      const run = match.slice(slashes.length + (found[2] ?? '').length)
      if (!secret(run)) continue
      const tail = kept(run)
      const end = found.index + match.length - tail.length
      edits.push({ start: found.index + runKept(match, slashes, json), end, text: REDACTED })
      for (const hex of tail.matchAll(HEX_DIGITS)) {
        edits.push({ start: end + hex.index, end: end + hex.index + hex[0].length, text: REDACTED })
      }
    }
    return edits
  }
  const { text } = input
  if (!json) return apply(input, runEdits(text))
  const numbers = jsonTokens(text).filter(
    (token) =>
      text.charAt(token.start) !== QUOTE && runEdits(text.slice(token.start, token.end)).length > 0,
  )
  const hidden = apply(input, valueEdits(numbers))
  return apply(hidden, runEdits(hidden.text))
}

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

/** Redacts `text`; `form` when it is a decoded form run, whose spaces are re-encoded as `+`. */
/** Each query pair with a sensitive name loses its value (`code=` too, unlike JSON keys). */
function queryEdits(text: string): Edit[] {
  const edits: Edit[] = []
  for (const pair of text.matchAll(QUERY_PAIR)) {
    const [match, before, name] = pair
    if (!isSensitiveParamName(name)) continue
    const start = pair.index + before.length + name.length + 1
    edits.push({ start, end: pair.index + match.length, text: REDACTED })
  }
  return edits
}

/** `input` with the edits `pass` finds in its text applied. */
const step = (input: Tracked, pass: (text: string) => Edit[]): Tracked =>
  apply(input, pass(input.text))

/** Redacts `input`; `form` when it is a decoded form run, whose spaces are re-encoded as `+`. */
function redactPlainText(input: Tracked, form = false): Tracked {
  const captured = isJson(input.text)
  let out = step(input, (text) => headerEdits(text, captured))
  for (const pattern of SECRET_PATTERNS) out = step(out, (text) => secretEdits(text, pattern))
  // JSON fields keep `"code": "E_X"` (credential names only); query pairs also scrub `code=`.
  out = step(step(step(step(out, htmlEdits), jsonKeyEdits), queryEdits), proseEdits)
  out = redactRuns(out, form ? FORM_HEX_RUN : HEX_RUN, () => true, captured, keptTail)
  return redactRuns(out, BASE64_RUN, looksRandom, captured)
}

// A run of percent-encoded, unreserved and `+` characters (group 2; group 1 is the character
// before it, a stray `%` included, so a run is never rescanned). One holding an encoded quote may
// be URL-encoded JSON.
const ENCODED_RUN = /(^|[^\w.~!*'()+-])((?:%[0-9A-Fa-f]{2}|[\w.~!*'()+-])+)/g
const ENCODED_QUOTE = /%22/i
const PLUS = /\+/g
const ENCODED_SPACE = /%20/g
// A `\u` escape: the letter and its four hex digits.
const UNICODE_ESCAPE_LENGTH = 5

/** How many backslashes end right before `end`. */
function backslashesBefore(text: string, end: number): number {
  let run = 0
  while (text.charAt(end - run - 1) === BACKSLASH) run += 1
  return run
}

/**
 * What goes before a redacted run that starts right after an odd backslash run in a JSON document
 * (`\nn<b64>%22`): the run's first letter belongs to the text's own escape, but the run is read
 * with it, as before. A redaction that keeps the run's start keeps the escape; one that replaced
 * it keeps a one-letter escape (a control character, never part of a token) and drops the
 * backslash of a `\u` escape, whose digits may encode a character of the secret (#519).
 */
function escapeBefore(encoded: string, clean: string): string {
  const escape = encoded.slice(0, encoded.startsWith('u') ? UNICODE_ESCAPE_LENGTH : 1)
  if (clean.startsWith(escape)) return BACKSLASH
  return escape.length === 1 ? `${BACKSLASH}${escape}` : ''
}

/**
 * URL-encoded JSON in free text (`state=%7B%22token%22…`): each run holding an encoded quote is
 * decoded (`+` as a space, as in a form body), redacted once (never decoded again: nested
 * encodings would cost quadratic time) and re-encoded, with `+` for a space if the run used it; a
 * run with nothing to redact, or that does not decode, is kept as written. Every pass reads a
 * form run's `+` as a space but the hex pass, which reads one after a hex run as the `+` of its
 * tail (#535): rewriting the `+` before decoding joined the words around it for the passes before
 * it (#535 review). In a JSON document a run after a JSON escape leaves the escape whole
 * (`escapeBefore`).
 */
function redactEncoded(input: Tracked): Tracked {
  const { text } = input
  const json = isJson(text)
  const edits: Edit[] = []
  for (const found of text.matchAll(ENCODED_RUN)) {
    const [, before, encoded] = found
    if (!ENCODED_QUOTE.test(encoded)) continue
    const form = encoded.includes('+')
    let decoded: string
    try {
      decoded = decodeURIComponent(form ? encoded.replace(PLUS, ' ') : encoded)
    } catch {
      continue
    }
    const clean = redactPlainText(source(decoded), form)
    if (clean.text === decoded) continue
    const start = found.index + before.length
    // In valid JSON an odd backslash run before a run character escapes it (`\b`, `\f`, `\n`,
    // `\r`, `\t`, `\u`): no other run character may follow one.
    const escaped = json && backslashesBefore(text, start) % 2 === 1
    const lead = escaped ? escapeBefore(encoded, clean.text) : before
    if (lead !== before) edits.push({ start: found.index, end: start, text: lead })
    const starts = encodedStarts(encoded, decoded.length)
    edits.push(...reencodedEdits(text, start, encoded, starts, clean, form))
  }
  return apply(input, edits)
}

// The length of a UTF-8 sequence by its lead byte: 4 from F0, 3 from E0, 2 from C0, else 1.
const UTF8_LEADS: readonly (readonly [number, number])[] = [
  [0xf0, 4],
  [0xe0, 3],
  [0xc0, 2],
]
// A UTF-8 sequence this long decodes to a surrogate pair.
const UTF8_PAIR_LENGTH = 4

/**
 * Where each UTF-16 unit of `encoded`, once decoded (`length` units), starts in it, plus its
 * length at the end. Both units of a surrogate pair start where their sequence does.
 */
function encodedStarts(encoded: string, length: number): Int32Array {
  const starts = new Int32Array(length + 1)
  let unit = 0
  for (let i = 0; i < encoded.length;) {
    let bytes = 1
    if (encoded.charAt(i) === '%') {
      const lead = parseInt(encoded.slice(i + 1, i + PERCENT_ESCAPE_LENGTH), HEX_RADIX)
      bytes = UTF8_LEADS.find(([min]) => lead >= min)?.[1] ?? 1
    }
    const units = bytes === UTF8_PAIR_LENGTH ? 2 : 1
    for (let n = 0; n < units; n += 1) {
      starts[unit] = i
      unit += 1
    }
    i += encoded.charAt(i) === '%' ? bytes * PERCENT_ESCAPE_LENGTH : 1
  }
  starts[length] = encoded.length
  return starts
}

/**
 * Edits writing `clean`, the redacted decoding of the `encoded` run at `start` of `text` (each
 * decoded unit starting at `starts`), back over it, re-encoded (a space as `+` in a `form` run): a kept character written as it was stays
 * untouched, one written differently shows the units it decoded from, a written one (a marker)
 * shows nothing, and the units of every character the redaction dropped go.
 */
function reencodedEdits(
  text: string,
  start: number,
  encoded: string,
  starts: Int32Array,
  clean: Tracked,
  form: boolean,
): Edit[] {
  const edits: Edit[] = []
  let at = start
  let i = 0
  for (const char of clean.text) {
    const written = encodeURIComponent(char)
    const shown = form ? written.replace(ENCODED_SPACE, '+') : written
    if (clean.from[i] === -1) edits.push({ start: at, end: at, text: shown })
    else {
      const unitStart = start + starts[clean.from[i]]
      const unitEnd = start + starts[clean.to[i + char.length - 1]]
      if (unitStart > at) edits.push({ start: at, end: unitStart, text: '' })
      if (text.slice(unitStart, unitEnd) !== shown) {
        edits.push({ start: unitStart, end: unitEnd, text: shown, shows: true })
      }
      at = unitEnd
    }
    i += char.length
  }
  if (at < start + encoded.length) edits.push({ start: at, end: start + encoded.length, text: '' })
  return edits
}

// A 32+ hex run right after a `\n`, `\t` or `\r` escape or a `\u` escape's four digits (#533),
// written as a backslash or as `%5C` (groups 1 and 2: the backslash run, the escape), or a quote
// and its backslash run (no group). Every pass above leaves such a run: the escape ends in a word
// character, so the hex pass finds no boundary, and lowercase hex never looks random. Each
// pattern starts only at the beginning of a backslash run, so no run is rescanned. The letter is
// lowercase only: `\N` in `C:\data\N…` is no escape.
const ESCAPED_HEX = /(?<!\\)(?:\\*"|(\\+)([nrt]|u[0-9a-fA-F]{4})[0-9a-fA-F]{32,}\b)/g
// In URL-encoded text a hex digit may itself be written as its `%XX` escape (`%30`-`%39`,
// `%41`-`%46`, `%61`-`%66`), which decodes the same (#540); `\b` and `\f` count there too, since
// the hex pass can't read such a run. The run ends where no digit follows, written or encoded, or
// failing that where a run of 32+ written digits ends, as before (`<hex>%65%33_x`, whose encoded
// digits run into a word character).
const URL_HEX_DIGIT = '(?:[0-9a-fA-F]|%(?:3[0-9]|[46][1-6]))'
const URL_ESCAPED_HEX = new RegExp(
  String.raw`(?<!%5[Cc])(?:(?:%5[Cc])*%22|((?:%5[Cc])+)([bfnrt]|u[0-9a-fA-F]{4})(?:${URL_HEX_DIGIT}{32,}(?!${URL_HEX_DIGIT})\b|[0-9a-fA-F]{32,}\b))`,
  'g',
)
// A run that could be part of a JSON number one level down: digits with at most one exponent `e`.
const NUMBER_PART = /^[0-9]*(?:[eE][0-9]*)?$/
// The length of `%5C`.
const ENCODED_BACKSLASH_LENGTH = 3
const HEX_RADIX = 16
// A word character or a backslash: what an escape one JSON level down is written in.
const ESCAPE_PART = /[\w\\]/
// One JSON level down every backslash is written twice: an escape there is a run of 2 (mod 4).
const NESTED_RUN = 4
const NESTED_ESCAPE = 2

/**
 * Whether `escape` is a `\u` escape for a word character or a backslash (`\u0061`, `\u005c`),
 * which may be part of an escape one JSON level down (`\u005c\u006e` is `\n` there, `\\\u0075`
 * the `u` of a `\u` escape): hiding the run after it would break that level, so it stays.
 */
function partOfEscape(escape: string): boolean {
  return (
    escape.length > 1 && ESCAPE_PART.test(String.fromCharCode(parseInt(escape.slice(1), HEX_RADIX)))
  )
}

/**
 * Whether a backslash `run` before a hex run ends in an escape: after an odd run, an escape in
 * the text itself; after a run of 2 (mod 4) in a string opened by an escaped quote (`quote`, the
 * backslashes before the last quote, is odd), an escape in a JSON string inside a JSON string
 * (#539). Outside such a string a run of 2 is a literal backslash (`C:\\n…`, a Windows path), and
 * deeper levels are not read.
 */
function endsInEscape(run: number, quote: number): boolean {
  return run % 2 === 1 || (quote % 2 === 1 && run % NESTED_RUN === NESTED_ESCAPE)
}

/**
 * Whether the `hex` run after `escape` (its backslash run `run` long, already an escape) stays
 * because it could be part of a JSON number one level down (`NUMBER_PART`; `\u003a1234…` is
 * `:1234…` there): only after a `\u` escape or a nested one (an even run), never after a
 * top-level `\n`, `\t` or `\r`, whose run the previous release hid, digits or not (#527).
 */
function keptAsNumber(escape: string, run: number, hex: string): boolean {
  return (escape.length > 1 || run % 2 === 0) && NUMBER_PART.test(hex)
}

/**
 * Hides each `pattern` run's hex digits where its backslashes (each `width` long) end in an
 * escape, keeping the escape, unless it is a `\u` escape for part of an escape one level down
 * (`partOfEscape`) or the run could be a JSON number there (`keptAsNumber`): then the run stays.
 * A quote match (a backslash run and a quote, each `width` long, no group set) only records its
 * backslash run, so the pass stays one linear scan.
 */
function escapedHexEdits(text: string, pattern: RegExp, width: number, marker: string): Edit[] {
  const edits: Edit[] = []
  let quote = 0
  for (const found of text.matchAll(pattern)) {
    const [match] = found
    const slashes: string | undefined = found[1]
    const escape: string | undefined = found[2]
    if (slashes === undefined || escape === undefined) {
      quote = match.length / width - 1
      continue
    }
    const run = slashes.length / width
    const start = found.index + slashes.length + escape.length
    // Encoded digits (`%31`) read as the digits they encode.
    const hex = decodeURIComponent(match.slice(slashes.length + escape.length))
    if (endsInEscape(run, quote) && !partOfEscape(escape) && !keptAsNumber(escape, run, hex)) {
      edits.push({ start, end: found.index + match.length, text: marker })
    }
  }
  return edits
}

/**
 * Hides the hex digits of each run after an escape, keeping the escape (`\n[redacted]`,
 * `\u0020[redacted]`, or `%5Cn%5Bredacted%5D` in URL-encoded text): the last backslash is an
 * escape only after an even run of them, or one JSON level down (`endsInEscape`); a run that could
 * be a JSON number one level down after a `\u` or nested escape stays (`keptAsNumber`). A final
 * pass over the finished output, it only rewrites hex digits still visible there, so it never
 * shows anything the passes before it hid (#527).
 */
function redactEscapedHex(input: Tracked): Tracked {
  const plain = step(input, (text) => escapedHexEdits(text, ESCAPED_HEX, 1, REDACTED))
  return step(plain, (text) =>
    escapedHexEdits(text, URL_ESCAPED_HEX, ENCODED_BACKSLASH_LENGTH, encodeURIComponent(REDACTED)),
  )
}

// --- Normalized pass: names read after every escape decodes (#596) ------------------------------
//
// The passes above read each shape where it is written. This one reads their output again with
// its escapes decoded into a `Reading`: one character per unit of source, each unit a raw
// character, a `%XX` escape, or a backslash run with the character it escapes (`\uXXXX` whole).
// `from` / `to` keep every unit's source span, so a value found in the decoded text is cut out of
// the original along whole units: no escape is ever split, and a JSON string stays valid at every
// level. A `"` keeps its escape level (`quoteLevel` of its backslash run), so a quoted value
// closes at a quote of its own level and stops at a lower one (the string around it closing).

/** A stretch of source with its escapes decoded, each decoded character mapped back. */
interface Reading {
  /** The text read; `from` / `to` index into it. */
  readonly source: string
  readonly chars: string
  /** Where each character's unit starts in the source. */
  readonly from: readonly number[]
  /** Where each character's unit ends in the source. */
  readonly to: readonly number[]
  /** The escape level of each `"`; -1 for every other character. */
  readonly levels: readonly number[]
  /** Whether each character was written as an escape (`%XX`, `\…`) rather than as itself. */
  readonly escaped: readonly boolean[]
  /** Whether each character was written as a `%XX` escape of its own. */
  readonly percent: readonly boolean[]
  /** Whether a one-letter escape (`\n`, `\t`…) was read, so a letter reading differs. */
  readonly letters: boolean
  /** The tables `nextStop` built for this reading, by kind. */
  readonly stops: Map<string, Int32Array>
}

const PERCENT_ESCAPE_LENGTH = 3
const UNICODE_DIGITS = 4
const FIRST_PRINTABLE = 0x20
const IS_HEX = /^[0-9A-Fa-f]+$/
const SPACE = ' '

/** A decoded control character reads as a space: only a raw line break ends a line. */
const printable = (char: string): string => (char.charCodeAt(0) < FIRST_PRINTABLE ? SPACE : char)

/** The character at `i` (before `end`), with a `%XX` escape decoded, and where the next starts. */
function atom(text: string, i: number, end: number): readonly [string, number] {
  if (i >= end) return ['', i]
  const hex = text.slice(i + 1, i + PERCENT_ESCAPE_LENGTH)
  if (text.charAt(i) === '%' && i + PERCENT_ESCAPE_LENGTH <= end && IS_HEX.test(hex)) {
    return [printable(String.fromCharCode(parseInt(hex, HEX_RADIX))), i + PERCENT_ESCAPE_LENGTH]
  }
  return [text.charAt(i), i + 1]
}

/** The character four (possibly `%XX`-written) hex digits at `start` spell, and their end. */
function unicodeEscape(text: string, start: number, end: number): readonly [string, number] {
  let digits = ''
  let i = start
  for (let n = 0; n < UNICODE_DIGITS; n += 1) {
    const [digit, next] = atom(text, i, end)
    digits += digit
    i = next
  }
  return digits.length === UNICODE_DIGITS && IS_HEX.test(digits)
    ? [printable(String.fromCharCode(parseInt(digits, HEX_RADIX))), i]
    : ['', start]
}

/**
 * `text` from `start` to `end` decoded: `%XX` once, then each backslash run (`%5C` counts) with
 * the character after it as one unit, at any JSON level. A one-letter escape reads as a space,
 * or as its letter when `letters` (so `x\\token` still reads `xtoken`); a run left at the end
 * reads as nothing.
 */
function decode(text: string, start: number, end: number, letters: boolean): Reading {
  const chars: string[] = []
  const from: number[] = []
  const to: number[] = []
  const levels: number[] = []
  const escaped: boolean[] = []
  const percent: boolean[] = []
  let sawLetter = false
  const push = (char: string, unitStart: number, unitEnd: number, level: number): void => {
    chars.push(char)
    from.push(unitStart)
    to.push(unitEnd)
    levels.push(char === QUOTE ? level : -1)
    escaped.push(unitEnd - unitStart > 1)
    percent.push(unitEnd - unitStart === PERCENT_ESCAPE_LENGTH && text.charAt(unitStart) === '%')
  }
  let i = start
  while (i < end) {
    let [char, next] = atom(text, i, end)
    if (char !== BACKSLASH) {
      push(char, i, next, 0)
      i = next
      continue
    }
    let run = 0
    while (char === BACKSLASH) {
      run += 1
      ;[char, next] = atom(text, next, end)
    }
    if (char === 'u') {
      const [decoded, after] = unicodeEscape(text, next, end)
      if (decoded !== '') {
        push(decoded, i, after, quoteLevel(run))
        i = after
        continue
      }
    }
    if (ESCAPE_LETTER.test(char)) {
      sawLetter = true
      push(letters ? char : SPACE, i, next, 0)
    } else if (char !== '') push(char, i, next, quoteLevel(run))
    i = next
  }
  return {
    chars: chars.join(''),
    from,
    to,
    levels,
    escaped,
    percent,
    letters: sawLetter,
    source: text,
    stops: new Map(),
  }
}

// A name (a run of name characters, `[redacted]` included), up to 16 spaces or quotes (a JSON
// key's closing quote), a `:` or `=`, and the spaces and line breaks after it, a form `+`
// included. Starts only where a run starts.
// Whitespace before a separator that main's passes do not read past (CR, VT, FF, NBSP, U+2028…):
// a line name after it reads to the end of the line, as a header does (`x-api-key\v: Basic S`).
const ODD_GAP = new RegExp(String.raw`[^\S${HEADER_GAP_CHARS}]`)
// An unquoted line name main's header-line pass does not read either: more of its gap characters
// before its separator than it allows (HEADER_GAP_MAX), or a line break after it
// (`x-api-key:\nS3CRET`).
const LONG_GAP = new RegExp(`^[${HEADER_GAP_CHARS}]{${HEADER_GAP_MAX + 1},}$`)
const AFTER_BREAK = /[\n\r]/
const NORMALIZED_NAME = /(?<![\w.[\]/-])([\w.[\]/-]+)([\s"']{0,16})([:=])(?:\s|\+){0,16}/g
const NAME_RUN = /[\w.[\]/-]+/g
// A header name is read with any prefix (`XCookie`, `my_cookie`), and its value to the line end.
const HEADER_WORD = /cookie|authorization/i
// A name main's header-line pass reads to the line end: as a header here only where an escape
// in it or its separator, or a CR before the separator, keeps main's passes from reading it
// (`X-Api-Key\u003a S3CRET`, `X-Api-Key\r: Basic S3CRET`).
const LINE_NAME = /cookie|authorization|x-api-key/i
// A character that can go on a base64 / hex token, so a marker it follows didn't end the token.
const TAIL_CHAR = /[A-Za-z0-9+/_=-]/
// A marker's tail that goes with it: a token joiner, after any form spaces (`+-zKLlW==`).
const MARKER_TAIL = /^\+*[/_=-]/
// What ends a value right after a marker, written as itself (an escaped one is part of the value).
const MARKER_END = /[,;&+}\])"]/
// A value starting with one of these is no value (`token: , next`, `{"password": }`).
const NO_VALUE = /[,;}\])]/
// What a JSON string can be followed by; a quote then anything else opens a value.
const AFTER_STRING = /[,}\]:"]/
// A quoted value holding only these is the gap between two JSON strings (`"token: ","x"`).
const STRING_GAP = /[\s,:{}[\]]/
const CARRIAGE_RETURN = '\r'
const WHITESPACE = /\s/
const LINE_SPACE = /[^\S\n]/
const INNER_SPACE = /\S\s+\S/
const ENCODED_REDACTED = encodeURIComponent(REDACTED)
const VALUE_ATTRIBUTE = /^(?:value|content)$/i
const NORMALIZED_TAG = /<[A-Za-z][^<]*/g
const TAG_ATTRIBUTE = /(?<![\w:-])([\w:-]+)\s*=\s*/g
const AUTHORITY_END = /[/?#\s"'<>\\]/
const URL_SCHEME_END = '://'
// A one-letter escape behind four or more backslashes (a `\n` two JSON levels down or deeper).
const DEEP_LETTER_ESCAPE = /^(?:\\|%5[Cc]){4,}[bfnrt]$/
const UNIT_BACKSLASH = /\\|%5[Cc]/g
const ENCODED_HEX_RUN = /(?<![A-Za-z0-9])[0-9A-Fa-f]{32,}([A-Za-z0-9+/_=-]*)/g

/** Whether `name` before `separator` names a credential, an earlier marker included (#511). */
function namesCredential(name: string, separator: string): boolean {
  return (
    name.endsWith(REDACTED) ||
    isProseCredential(name, true) ||
    (separator === '=' && isSensitiveParamName(name))
  )
}

/**
 * For each index of `reading`, the first index at or after it where `stops` holds (the text's
 * length when none does). Built once per `kind` and kept on the reading, so every scan below
 * costs one lookup however many names start one: a value is never walked twice.
 */
function nextStop(reading: Reading, kind: string, stops: (i: number) => boolean): Int32Array {
  const cached = reading.stops.get(kind)
  if (cached !== undefined) return cached
  const { length } = reading.chars
  const next = new Int32Array(length + 1)
  next[length] = length
  for (let i = length - 1; i >= 0; i -= 1) next[i] = stops(i) ? i : next[i + 1]
  reading.stops.set(kind, next)
  return next
}

/** The first character at or after `start` that is not whitespace. */
function nextVisible(reading: Reading, start: number): number {
  const { chars } = reading
  return nextStop(reading, 'visible', (i) => !WHITESPACE.test(chars.charAt(i)))[start]
}

/** The first character at or after `start` that is not a space or tab on the same line. */
function nextOnLine(reading: Reading, start: number): number {
  const { chars } = reading
  return nextStop(reading, 'line', (i) => !LINE_SPACE.test(chars.charAt(i)))[start]
}

/** Whether `start` holds an earlier pass's marker that nothing of a value goes on after. */
function isWholeMarker(reading: Reading, start: number): boolean {
  const { chars, escaped } = reading
  const next = start + REDACTED.length
  const char = chars.charAt(next)
  return (
    chars.startsWith(REDACTED, start) &&
    (next === chars.length || WHITESPACE.test(char) || (!escaped[next] && MARKER_END.test(char)))
  )
}

/**
 * Where the quoted value opening at `open` ends: a `"` value at its closing quote (a `"` of its
 * own level) or a lower-level `"` (the string around it closed); a `'` value at a `'` or any `"`
 * (it may sit in JSON); either at a raw line break when `lines`, else at `limit`.
 */
function quoteEnd(reading: Reading, open: number, limit: number, lines: boolean): number {
  const { chars, levels } = reading
  const quote = chars.charAt(open)
  const level = levels[open]
  const ends = nextStop(reading, `${quote}${level}${lines}`, (i) => {
    const char = chars.charAt(i)
    if (char === QUOTE) return quote === "'" || levels[i] <= level
    return char === quote || (lines && isLineBreak(chars, i))
  })
  return Math.min(ends[open + 1], limit)
}

/** Whether the quoted value opening at `open` closes at `end` (rather than stopping there). */
function closesAt(reading: Reading, open: number, end: number): boolean {
  const { chars, levels } = reading
  return (
    end < chars.length &&
    chars.charAt(end) === chars.charAt(open) &&
    (chars.charAt(open) === "'" || levels[end] === levels[open])
  )
}

/** Whether a raw line break (`\n`, or the `\r` of a `\r\n`) is at `i`. */
function isLineBreak(chars: string, i: number): boolean {
  const char = chars.charAt(i)
  return char === NEWLINE || (char === CARRIAGE_RETURN && chars.charAt(i + 1) === NEWLINE)
}

/** Whether the quoted value from `open` to `end` holds only a gap between JSON strings. */
function isStringGap(reading: Reading, open: number, end: number): boolean {
  const { chars } = reading
  return nextStop(reading, 'gap', (i) => !STRING_GAP.test(chars.charAt(i)))[open + 1] >= end
}

/** Where a header value at `start` ends: the line end or a quote that closes a JSON string. */
function headerValueEnd(reading: Reading, start: number): number {
  const { chars } = reading
  return nextStop(reading, 'header', (i) => {
    const char = chars.charAt(i)
    if (char !== QUOTE) return char === NEWLINE
    const after = nextVisible(reading, i + 1)
    return after === chars.length || AFTER_STRING.test(chars.charAt(after))
  })[start]
}

/**
 * Where a bracketed value at `start` ends. After a quoted key (its quote at `level`) that is its
 * closing bracket as `scanContainer` reads the source, but no later than the line end or a `"`
 * of a lower level (the string around the key closed); after a bare name, as a header value
 * ends. A bracket inside one already scanned ends where that one does, so no text is scanned
 * twice.
 */
function bracketEnd(reading: Reading, start: number, level: number): number {
  const { chars, levels } = reading
  if (level === -1) return headerValueEnd(reading, start)
  // A key in text as written (`body {\n  "pass\u0077ord": {\n…`) is pretty-printed JSON there.
  if (level === 0) return containerEnd(reading, start, level)
  const line = nextStop(
    reading,
    `bracket${level}`,
    (i) => chars.charAt(i) === NEWLINE || (levels[i] !== -1 && levels[i] < level),
  )[start]
  return Math.min(line, containerEnd(reading, start, level))
}

/**
 * The unit after the bracket closing the one at `start`, as `scanContainer` reads the source. A
 * bracket inside one already scanned ends where that one does, so no text is scanned twice.
 */
function containerEnd(reading: Reading, start: number, level: number): number {
  let scanned = reading.stops.get('scanned')
  if (!scanned) {
    scanned = Int32Array.of(-1)
    reading.stops.set('scanned', scanned)
  }
  const { from, source } = reading
  if (start >= scanned[0]) {
    // A string a level deeper is read both ways, as one string (its brackets no container's, #595)
    // and as text; the container goes on to the later end, hiding more where the two disagree.
    const at = from[start]
    const end = Math.max(
      scanBrackets(source, at, level, false, false),
      scanBrackets(source, at, level, false, true),
    )
    scanned[0] = unitAt(reading, end)
  }
  return scanned[0]
}

/** The index of the first unit of `reading` starting at or after source offset `offset`. */
function unitAt(reading: Reading, offset: number): number {
  const { from } = reading
  let low = 0
  let high = from.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (from[middle] < offset) low = middle + 1
    else high = middle
  }
  return low
}

/** Where an unquoted value at `start` ends: whitespace, a quote, or a raw `&`. */
function wordEnd(reading: Reading, start: number): number {
  const { chars, escaped } = reading
  return nextStop(reading, 'word', (i) => {
    const char = chars.charAt(i)
    return WHITESPACE.test(char) || char === QUOTE || (char === '&' && !escaped[i])
  })[start]
}

/**
 * The decoded range a credential name's value at `start` hides, as [start, end]; an empty range
 * when there is none. A quoted value goes to its closing quote; one deeper than a quoted key is
 * no value of it. A quote with only a JSON gap before the next string closes the string the name
 * ends (`"token: ","x"`, no key `level`), so the next string is the value, unless it is a key. A
 * marker with nothing after it is no value, and an unfinished one goes on as a word. A header
 * value goes to its line end; a bracket as `bracketEnd` reads it; a word to its end.
 */
function valueRange(
  reading: Reading,
  start: number,
  header: boolean,
  level: number,
): readonly [number, number] {
  const { chars, levels } = reading
  const first = chars.charAt(start)
  if (first === QUOTE && level !== -1 && levels[start] > level) return [start, start]
  if (first === QUOTE || first === "'") {
    const end = quoteEnd(reading, start, chars.length, true)
    if (level === -1 && first === QUOTE && isStringGap(reading, start, end)) {
      // A gap left open (`"Cookie :": {` then a line break) is a key's quote: the value is no
      // string, and the passes that read the brackets hide it.
      if (!closesAt(reading, start, end)) return [start, start]
      const next = quoteEnd(reading, end, chars.length, true)
      const key = chars.charAt(nextVisible(reading, next + 1)) === ':'
      return closesAt(reading, end, next) && key ? [start, start] : [end + 1, next]
    }
    return [start + 1, end]
  }
  if (isWholeMarker(reading, start)) return [start, start]
  if (chars.startsWith(REDACTED, start)) return [start, wordEnd(reading, start)]
  const bracket = first === '{' || first === '['
  if (header) {
    const line = headerValueEnd(reading, start)
    // A quoted header key's bracket (`"Cookie\t": {` then a line break) may close lines later.
    return [
      start,
      bracket && level !== -1 ? Math.max(line, bracketEnd(reading, start, level)) : line,
    ]
  }
  if (NO_VALUE.test(first)) return [start, start]
  if (bracket) return [start, bracketEnd(reading, start, level)]
  return [start, wordEnd(reading, start)]
}

/**
 * Where the value at `start` of a name an earlier value hid ends, as main's passes read it: a
 * bracketed value at its closing bracket in the source, any other at the line end as written.
 */
function hiddenNameEnd(reading: Reading, start: number, container: boolean, level: number): number {
  const { chars, escaped } = reading
  if (container) return containerEnd(reading, start, level)
  return nextStop(reading, 'raw-line', (i) => chars.charAt(i) === NEWLINE && !escaped[i])[start]
}

/**
 * Whether the unit at `i` is a letter or `\u` escape (`\t`, `\\n`, `\u0020`): written with
 * something other than the character it reads as, and not as a `%XX`.
 */
function isLetterEscape(reading: Reading, i: number): boolean {
  const { escaped, percent, chars, source, to } = reading
  return escaped[i] && !percent[i] && source.charAt(to[i] - 1) !== chars.charAt(i)
}

/**
 * Every credential name's value in `reading`, as decoded ranges. `full` reads every credential
 * name. Without it (the pass before the regex passes) it reads header names (no bracketed value
 * of a quoted header key: the key pass hides that whole), a name with an escape between it and its
 * value (`sid\t=`), a key's value naming a credential itself (`"token":tokentoken\tS3CRET`, whose
 * name the key pass would hide), and any name inside a value it already hid, whose value then runs
 * to the line end or its closing bracket, as the regex passes would have read it.
 */
function nameValues(
  reading: Reading,
  add: (start: number, end: number) => void,
  full: boolean,
): void {
  const { chars, levels, escaped } = reading
  // Where the values this pass hid end: a name inside one has its value hidden here, since the
  // passes after this one no longer see it (`"Cookie":"auth":S3CRET`, `Cookie: a\"pass\tword\":`).
  let covered = -1
  const hide = (from: number, to: number, marks = true): void => {
    if (marks) covered = Math.max(covered, to)
    add(from, to)
  }
  NORMALIZED_NAME.lastIndex = 0
  for (let match = NORMALIZED_NAME.exec(chars); match;) {
    const [whole, name, gap, separator] = match
    const quote = gap.indexOf(QUOTE)
    // A quoted key written with an escape, which main's passes cannot read, may have its value
    // on a later line (`"pass\u0077ord":\n  "S3CRET"`).
    const matched = match.index + whole.length
    const escape = nextStop(reading, 'escaped', (i) => escaped[i])[match.index]
    const spelled = escape < match.index + name.length
    const start = quote !== -1 && spelled ? nextVisible(reading, matched) : matched
    const lineName = LINE_NAME.test(name)
    const bare =
      quote === -1 &&
      (LONG_GAP.test(gap) || AFTER_BREAK.test(whole.slice(name.length + gap.length)))
    const header =
      HEADER_WORD.test(name) || (lineName && (escape < matched || ODD_GAP.test(gap) || bare))
    const level = quote === -1 ? -1 : levels[match.index + name.length + quote]
    const first = chars.charAt(start)
    // A key ending in a marker (`"secret [redacted]":1`) names a string value only.
    const hiddenKey = name.endsWith(REDACTED) && quote !== -1 && first !== QUOTE
    const credential = namesCredential(name, separator) && !hiddenKey
    const container = first === '{' || first === '['
    const named = match.index + name.length
    // An escape main's passes read as written (`sid \"\t:`, `password \n: \n`) before the value.
    const escapedGap =
      nextStop(reading, 'gap-escape', (i) => isLetterEscape(reading, i))[named] < start
    // An escaped separator after a space (`token %3A S3CRET`), which main's passes read as the value.
    const encodedSeparator = escaped[named + gap.length] && quote === -1 && /\s/.test(gap)
    // A header name keeps its value to the line end there, however much of it was hidden.
    const hidden = match.index < covered && (start >= covered || lineName)
    const early =
      (header && !(level !== -1 && container)) ||
      (credential && (escapedGap || encodedSeparator || (spelled && quote !== -1))) ||
      hidden
    if (full ? header || credential : early) {
      const [from, to] = valueRange(reading, start, header, level)
      // Before main's passes, a quoted key's word value ends as a JSON scalar does, so their
      // brackets still close; the pass after them reads the marker on as a word.
      const scalar = !full && !header && level !== -1 && from === start && !container
      const ends =
        scalar && nextStop(reading, 'scalar', (i) => SCALAR_END.includes(chars.charAt(i)))
      // A name this pass hid (`"token\t":x-api-key = S3CRET\n…`) loses main's reading of its
      // value, which runs past written line breaks: its value goes on to the line end as written,
      // or to its closing bracket.
      const late = hidden && !full ? hiddenNameEnd(reading, start, container, level) : 0
      const end = Math.max(late, ends ? Math.min(to, ends[from]) : to)
      // A header's line value with no quote in or before it ends in the key it is in
      // (`"Set-Cookie: x":`), whose name main's passes still read as the header's.
      const quoted = nextStop(reading, 'quote', (i) => chars.charAt(i) === QUOTE)[start] < end
      // An escape between a bare name's separator and its word value goes with it: main's passes
      // would read it (`password:\t[redacted]`) as the start of a value ending in the marker's
      // `]`. After a quoted key (`password \":\t`) they read on to the line end, so it stays.
      const separated = named + gap.length + separator.length
      const cut = escapedGap && from === start && !header && quote === -1 ? separated : from
      hide(cut, end, !header || quoted)
    } else if (credential) {
      const end = wordEnd(reading, start)
      const next = nextOnLine(reading, end)
      // Only the word's end can name (PROSE_SUFFIX is anchored there): reading all of it per
      // match is quadratic in a run of names (`token:token:…`) on engines without that shortcut.
      const tail = chars.slice(Math.max(start, end - PROSE_SUFFIX_SPAN), end)
      const wordNamed = isProseCredential(tail, false)
      if (wordNamed && next > end) {
        const [from, to] = valueRange(reading, next, false, -1)
        hide(from, to)
        // Its value comes after an `is` (`token: pwd is S3CRET`, #512), which goes too.
        const after = nextOnLine(reading, to)
        if (chars.slice(from, to) === 'is' && after > to && readsChains()) {
          hide(...valueRange(reading, after, false, -1))
        }
      }
    }
    // A value is read for names too (`"token":aCookie: S3CRET`): its edit and theirs merge.
    NORMALIZED_NAME.lastIndex = start
    match = NORMALIZED_NAME.exec(chars)
  }
}

/**
 * The `value` / `content` attributes of every tag in `reading` another attribute names a
 * credential. A double-quoted value holding only a JSON gap is the string around the tag
 * closing (`value=","n":1`), not a value.
 */
function tagValues(reading: Reading, add: (start: number, end: number) => void): void {
  const { chars } = reading
  NORMALIZED_TAG.lastIndex = 0
  for (const tag of chars.matchAll(NORMALIZED_TAG)) {
    const end = tag.index + tag[0].length
    const values: [number, number][] = []
    let credential = false
    const body = tag[0]
    TAG_ATTRIBUTE.lastIndex = 0
    for (let attr = TAG_ATTRIBUTE.exec(body); attr;) {
      const start = tag.index + attr.index + attr[0].length
      const first = chars.charAt(start)
      const quoted = first === QUOTE || first === "'"
      const close = quoted
        ? quoteEnd(reading, start, end, true)
        : Math.min(wordEnd(reading, start), end)
      const range: [number, number] = quoted ? [start + 1, close] : [start, close]
      if (first === QUOTE && isStringGap(reading, start, close)) range[1] = start
      else if (VALUE_ATTRIBUTE.test(attr[1])) values.push(range)
      else credential ||= isProseCredential(chars.slice(range[0], range[1]), true)
      // After a value that never closed, the tag is read on from inside it (#504).
      const closed = !quoted || closesAt(reading, start, close)
      TAG_ATTRIBUTE.lastIndex = (closed ? Math.max(range[1], start + 1) : start + 1) - tag.index
      attr = TAG_ATTRIBUTE.exec(body)
    }
    if (credential) for (const [from, to] of values) add(from, to)
  }
}

/** The password of every URL's userinfo (`scheme://user:password@host`) in `reading`. */
function userinfoValues(reading: Reading, add: (start: number, end: number) => void): void {
  const { chars } = reading
  for (let scheme = chars.indexOf(URL_SCHEME_END); scheme !== -1;) {
    const start = scheme + URL_SCHEME_END.length
    let colon = -1
    let at = -1
    let end = start
    for (; end < chars.length && !AUTHORITY_END.test(chars.charAt(end)); end += 1) {
      if (chars.charAt(end) === '@') at = end
      else if (chars.charAt(end) === ':' && colon === -1) colon = end
    }
    if (colon !== -1 && colon < at) add(colon + 1, at)
    scheme = chars.indexOf(URL_SCHEME_END, end)
  }
}

/**
 * Whether the character at `at` is a one-letter escape two or more JSON levels down: a run of
 * 2^k backslashes (k >= 2) before the letter, inside a string whose quote (the latest `"` before
 * it) is at level k or deeper. Anywhere else such a run is literal backslashes (`C:\\\\n…`).
 */
function isDeepEscape(text: string, reading: Reading, at: number): boolean {
  if (at < 0) return false
  const unit = text.slice(reading.from[at], reading.to[at])
  if (!DEEP_LETTER_ESCAPE.test(unit)) return false
  const run = unit.split(UNIT_BACKSLASH).length - 1
  return quoteLevelBefore(reading, at) >= Math.floor(Math.log2(run))
}

/** The escape level of the latest `"` before `at` in `reading`; -1 when none is. */
function quoteLevelBefore(reading: Reading, at: number): number {
  const { chars, levels } = reading
  let table = reading.stops.get('quoteBefore')
  if (table === undefined) {
    table = new Int32Array(chars.length + 1)
    let level = -1
    for (let i = 0; i < chars.length; i += 1) {
      table[i] = level
      if (chars.charAt(i) === QUOTE) level = levels[i]
    }
    reading.stops.set('quoteBefore', table)
  }
  return table[at]
}

/**
 * Every run of 32+ hex digits some of which are `%XX`-written (`q=%30%31…`), or right after a
 * one-letter escape two or more JSON levels down (`\\\\n<hex>`, where the hex pass stops reading),
 * with its tail unless the tail names something. Before main's passes (`full` off) only a run
 * written with `%XX` digits is read, so the hex pass never splits it from its tail (#560).
 */
function encodedHexValues(
  text: string,
  reading: Reading,
  add: (start: number, end: number) => void,
  full: boolean,
): void {
  const { chars, percent } = reading
  for (const run of chars.matchAll(ENCODED_HEX_RUN)) {
    const end = run.index + run[0].length
    const digitsEnd = end - run[1].length
    const deep = full && isDeepEscape(text, reading, run.index - 1)
    if (!deep && !percent.slice(run.index, digitsEnd).includes(true)) continue
    add(run.index, namesSomething(run[1]) ? digitsEnd : end)
  }
}

/**
 * The tail of each earlier marker that a token joiner starts (`[redacted]-abc9`, `[redacted]==`;
 * a form `+` only right after an escape), unless it names something: the hex pass leaves it.
 */
function markerTails(reading: Reading, add: (start: number, end: number) => void): void {
  const { chars, escaped } = reading
  for (let at = chars.indexOf(REDACTED); at !== -1;) {
    const after = at + REDACTED.length
    let end = after
    while (end < chars.length && TAIL_CHAR.test(chars.charAt(end))) end += 1
    const tail = chars.slice(after, end)
    const joined = !tail.startsWith('+') || escaped[at - 1] === true
    if (MARKER_TAIL.test(tail) && joined && !namesSomething(tail)) add(at, end)
    at = chars.indexOf(REDACTED, end)
  }
}

/** Every source range `text` from `start` to `end` hides once decoded, both readings. */
function decodedRanges(
  text: string,
  start: number,
  end: number,
  edits: Edit[],
  full: boolean,
): void {
  const read = (reading: Reading, all: boolean): void => {
    const { chars } = reading
    // A unit written with a `%` (a `%XX`, or an escape like `%5Cn`) makes the marker percent-encoded.
    const written = (i: number): boolean => text.charAt(reading.from[i]) === '%'
    const add = (from: number, to: number): void => {
      const marker = to - from === REDACTED.length && chars.startsWith(REDACTED, from)
      if (nextVisible(reading, from) >= to || marker) return
      const cut = { start: reading.from[from], end: reading.to[to - 1] }
      const encoded = nextStop(reading, 'written', written)[from] < to
      edits.push({ ...cut, text: encoded ? ENCODED_REDACTED : REDACTED })
    }
    nameValues(reading, add, full)
    tagValues(reading, add)
    if (!all) return
    encodedHexValues(text, reading, add, full)
    if (!full) return
    userinfoValues(reading, add)
    markerTails(reading, add)
  }
  const spaces = decode(text, start, end, false)
  read(spaces, true)
  if (spaces.letters) read(decode(text, start, end, true), false)
}

/** Whether a JSON key's decoded name, as one word, is a credential name or a header name. */
function isCredentialKey(text: string, start: number, end: number, full: boolean): boolean {
  const spaces = decode(text, start, end, false)
  const readings = spaces.letters
    ? [spaces.chars, decode(text, start, end, true).chars]
    : [spaces.chars]
  return readings.some((key) => {
    const name = key.trim()
    if (INNER_SPACE.test(name)) return false
    if (HEADER_WORD.test(name)) return true
    return full && [...name.matchAll(NAME_RUN)].some(([run]) => isCredentialName(run))
  })
}

/**
 * The edits for a JSON document: each string is read on its own, and a key whose decoded name is
 * a credential (`"tok\u0065n"`, `"Cookie\t"`) loses its whole value, as `redactJson` does.
 */
function jsonEdits(text: string, full: boolean): Edit[] {
  const edits: Edit[] = []
  for (const token of jsonTokens(text)) {
    if (text.charAt(token.start) !== QUOTE) continue
    decodedRanges(text, token.start + 1, token.end - 1, edits, full)
    const colon = skipSpace(text, token.end)
    const key = text.charAt(colon) === ':'
    if (!key || !isCredentialKey(text, token.start + 1, token.end - 1, full)) {
      continue
    }
    const value = skipSpace(text, colon + 1)
    const end = jsonValueEnd(text, value, 0)
    if (text.slice(value, end) !== JSON_REDACTED) {
      edits.push({ start: value, end, text: JSON_REDACTED })
    }
  }
  return edits
}

/**
 * `edits` sorted by start, a longer one first, and made disjoint: one starting inside a key's
 * replaced value is gone with it, and overlapping ranges merge into one marker.
 */
function mergeEdits(edits: readonly Edit[]): Edit[] {
  const sorted = [...edits].sort((a, b) => a.start - b.start || b.end - a.end)
  const merged: Edit[] = []
  for (const edit of sorted) {
    const last = merged.at(-1)
    if (last !== undefined && edit.start < last.end) {
      if (edit.end > last.end && last.text !== JSON_REDACTED) {
        merged[merged.length - 1] = { ...last, end: edit.end }
      }
      continue
    }
    merged.push(edit)
  }
  return merged
}

/**
 * The normalized pass; it only adds markers. Without `full` it reads header names and names an
 * escape hides from the regex passes; with it, every credential name. A JSON document is read
 * string by string (`jsonEdits`) and also as text, as `proseEdits` does: kept where the document
 * stays valid, else every string or scalar that reading touched is hidden whole (a key with its
 * value), so a document never hides less than the same text would.
 */
function redactNormalized(input: Tracked, full: boolean): Tracked {
  const { text } = input
  const prose: Edit[] = []
  decodedRanges(text, 0, text.length, prose, full)
  if (!isJson(text)) return apply(input, mergeEdits(prose))
  const edits = jsonEdits(text, full)
  const read = mergeEdits([...edits, ...prose])
  if (isJson(splice(text, read))) return apply(input, read)
  const ranges = [...prose]
    .sort((a, b) => a.start - b.start)
    .map(({ start, end }) => ({ start, end, json: true }))
  // A key hidden whole takes its value with it: no later pass reads its name any more.
  const hidden = overlapping(jsonTokens(text), ranges).flatMap((token) => {
    const colon = skipSpace(text, token.end)
    if (text.charAt(colon) !== ':') return [token]
    const value = skipSpace(text, colon + 1)
    return [token, { start: value, end: jsonValueEnd(text, value, 0) }]
  })
  const whole = hidden.map((token) => ({ ...token, text: JSON_REDACTED }))
  return apply(input, mergeEdits([...edits, ...whole]))
}

/**
 * The regex passes, as main had them before the normalizer; `deeper` reads a container's deeper
 * strings both ways (`scanContainer`), as the normalized reading does.
 */
function patternPasses(input: Tracked, deeper = false): Tracked {
  containerScan.deeper = deeper
  containerScan.disagreed = false
  try {
    return redactEscapedHex(redactPlainText(redactEncoded(input)))
  } finally {
    containerScan.deeper = true
  }
}

/**
 * The second reading of `raw` (`redactText`), with the shapes of #512 and #513 read further;
 * `first` is the normalized pass's result on `raw` when they make no difference to it.
 */
function chainedReading(raw: Tracked, first: Tracked | undefined): Tracked {
  chainScan.on = true
  try {
    return redactNormalized(patternPasses(first ?? redactNormalized(raw, false), true), true)
  } finally {
    chainScan.on = false
  }
}

/** The regex passes on `text`, as main had them (exported as the tests' oracle). */
export function redactPatterns(text: string): string {
  return patternPasses(source(text)).text
}

/**
 * For each source offset, how many source characters before it `result` shows, so whether it
 * shows a span whole is one subtraction.
 */
function shownBefore(result: Tracked, length: number): Int32Array {
  const open = new Int32Array(length + 1)
  for (let i = 0; i < result.text.length; i += 1) {
    if (result.from[i] === -1) continue
    open[result.from[i]] += 1
    open[result.to[i]] -= 1
  }
  const before = new Int32Array(length + 1)
  let depth = 0
  for (let i = 0; i < length; i += 1) {
    depth += open[i]
    before[i + 1] = before[i] + (depth > 0 ? 1 : 0)
  }
  return before
}

const ENCODED_UNIT = /%[0-9A-Fa-f]{2}/

/**
 * `read` with every character that shows a source character `shown` (`shownBefore`) does not
 * hidden: each run of them becomes one marker, percent-encoded where the run held a `%XX` escape.
 * Where that leaves a JSON document invalid, every string or scalar a run touched is hidden whole
 * instead, as `"[redacted]"`.
 */
function hideUnshown(read: Tracked, shown: Int32Array): Tracked {
  const { text, from, to } = read
  const leaks = (i: number): boolean =>
    from[i] !== -1 && shown[to[i]] - shown[from[i]] < to[i] - from[i]
  const edits: Edit[] = []
  let done = 0
  for (let i = 0; i < text.length; i += 1) {
    if (!leaks(i)) continue
    let end = i + 1
    while (end < text.length && leaks(end)) end += 1
    // An odd backslash run before the run would escape its marker, so the marker takes it too.
    // Only the backslashes since the marker before it count: that marker replaces the rest.
    let slashes = i
    while (slashes > done && text.charAt(slashes - 1) === '\\') slashes -= 1
    const start = (i - slashes) % 2 === 1 ? slashes : i
    const marker = ENCODED_UNIT.test(text.slice(start, end)) ? ENCODED_REDACTED : REDACTED
    edits.push({ start, end, text: marker })
    done = end
    i = end - 1
  }
  if (edits.length === 0) return read
  const out = apply(read, edits)
  if (!isJson(text) || isJson(out.text)) return out
  const ranges = edits.map(({ start, end }) => ({ start, end, json: true }))
  return apply(read, valueEdits(overlapping(jsonTokens(text), ranges)))
}

// --- Structure: values named across JSON values, JSON in text and strings, URL encoding --------
//
// The readings above go by how the text is written, so a value can sit where they don't look
// (#631 review): in the JSON value after a string ending in a credential word, nested or not
// (`["token: pwd:", "S3CRET"]`, `{"a": "token:", "b": ["S3CRET"]}`); in JSON embedded in a line
// of text (a console line joins its arguments with spaces, so it is no JSON document) or in a JSON
// string (`{"body": "{\"token\": \"S3CRET\"}"}`); or behind URL encoding
// (`msg=token%20is%20S3CRET`). This pass reads each of those as a layer, a decoded text whose
// characters map back to source spans (a `Tracked` over the source), and every value it finds
// named is hidden in the result. It looks for JSON in any text rather than in console lines only,
// so a channel that joins JSON into text (an error message, a log line) is read the same way. A
// name ending a document, or a JSON string, names what follows it there too: the next document or
// word of the text (`["token:"] ["S3CRET"]`, two console arguments), or the value after the string
// (`{"a": "[\"token:\"]", "b": "S3CRET"}`). Each layer's JSON is found in one pass over it
// (`readJson`), whatever its brackets, so the pass is linear in the layers it reads.

// A string ending in a name that names what follows it: a credential name, then a `:`, `=`, `is`
// (any case) or a space. Group 1 is the name, group 3 the `:` or `=`.
const DANGLING_NAME = /(?<![\w-])([\w-]+)(['"]?)(?:\s*([:=])|\s+(?:is\b)?)\s*$/i
// How much of a string's end DANGLING_NAME reads; a longer name ending it is still a credential.
const DANGLING_SPAN = 256
// What lies between a JSON string and the value it names: punctuation and keys.
const VALUE_GAP = `${JSON_SPACE},:]}`
const JSON_ESCAPES: Readonly<Record<string, string>> = {
  b: '\b',
  f: '\f',
  n: '\n',
  r: '\r',
  t: '\t',
}
const UNICODE_ESCAPE_END = 2 + UNICODE_DIGITS
const PERCENT_UNIT = /^%[0-9A-Fa-f]{2}$/
const URL_ESCAPED = /%[0-9A-Fa-f]{2}|\+/
// An `is` between spaces in any case but lower, which the passes above (0.51.1's) read as a value:
// this pass reads it as `is` (`token IS S3CRET`).
const ANY_CASE_IS = /(?<=[ \t])(?:IS|Is|iS)(?=[ \t])/g
// What may follow a JSON string in a document (the text end is in it too: `''` is in any string).
const STRING_FOLLOWERS = ',:]}'
const SIMPLE_ESCAPES = '"\\/bfnrt'
const SIMPLE_ESCAPE_LENGTH = 2
const UNICODE_DIGITS_AT = /^[0-9A-Fa-f]{4}$/
const JSON_SCALAR = /^(?:-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)$/
// What ends a scalar, or a run of text in a container.
const SCALAR_BREAK = `${JSON_PUNCTUATION}"`

/** What a JSON container read by `readJson` takes next: `first` is a value, a key or its close. */
type Expect = 'first' | 'value' | 'key' | 'colon' | 'next'

/** A container `readJson` is in: where it opens, and whether it is still valid JSON. */
interface Frame {
  readonly open: number
  readonly object: boolean
  valid: boolean
  expect: Expect
}

/**
 * The JSON `readJson` finds in a text, by index: where each string, scalar and closed container
 * starting there ends (`ends`), which strings are keys (`keys`), which containers are valid JSON
 * documents (`valid`), and where every string starts, in order (`strings`).
 */
interface JsonScan {
  readonly ends: Int32Array
  readonly keys: Uint8Array
  readonly valid: Uint8Array
  readonly strings: readonly number[]
}

/**
 * A JSON string `readJsonString` read: where it ends (past its closing quote, or where reading it
 * stopped when it never closes), whether its escapes and characters are valid JSON, whether a
 * quote closes it, and whether what follows that quote can follow a string in JSON (`fits`).
 */
interface JsonString {
  readonly end: number
  readonly valid: boolean
  readonly closed: boolean
  readonly fits: boolean
}

/** A layer the structure pass reads, its JSON, and the source ranges the pass hides. */
interface LayerRead {
  readonly layer: Tracked
  readonly json: JsonScan
  readonly edits: Edit[]
  readonly decoded: boolean
}

/** `layer`'s characters [start, end) read through `at`: a character and where the next starts. */
function decodeLayer(
  layer: Tracked,
  start: number,
  end: number,
  at: (i: number) => readonly [string, number],
): Tracked {
  const from = new Int32Array(end - start)
  const to = new Int32Array(end - start)
  const chars: string[] = []
  for (let i = start; i < end;) {
    const [char, next] = at(i)
    from[chars.length] = layer.from[i]
    to[chars.length] = layer.to[next - 1]
    chars.push(char)
    i = next
  }
  return {
    text: chars.join(''),
    from: from.subarray(0, chars.length),
    to: to.subarray(0, chars.length),
  }
}

/** The content of the JSON string `token` (of a valid JSON document) in `layer`, unescaped. */
function stringLayer(layer: Tracked, token: ProseValue): Tracked {
  const { text } = layer
  return decodeLayer(layer, token.start + 1, token.end - 1, (i) => {
    if (text.charAt(i) !== BACKSLASH) return [text.charAt(i), i + 1]
    const letter = text.charAt(i + 1)
    if (letter !== 'u') return [JSON_ESCAPES[letter] ?? letter, i + SIMPLE_ESCAPE_LENGTH]
    const end = i + UNICODE_ESCAPE_END
    return [
      String.fromCharCode(parseInt(text.slice(i + SIMPLE_ESCAPE_LENGTH, end), HEX_RADIX)),
      end,
    ]
  })
}

/** `layer` URL-decoded: each `%XX` one character (a byte, not UTF-8), `+` a space. */
function urlLayer(layer: Tracked): Tracked {
  const { text } = layer
  return decodeLayer(layer, 0, text.length, (i) => {
    const unit = text.slice(i, i + PERCENT_ESCAPE_LENGTH)
    if (PERCENT_UNIT.test(unit)) {
      return [String.fromCharCode(parseInt(unit.slice(1), HEX_RADIX)), i + PERCENT_ESCAPE_LENGTH]
    }
    return [text.charAt(i) === '+' ? SPACE : text.charAt(i), i + 1]
  })
}

/** Hides the source of `layer`'s characters [start, end). */
function hideRange(layer: Tracked, start: number, end: number, edits: Edit[]): void {
  if (end > start) edits.push({ start: layer.from[start], end: layer.to[end - 1], text: REDACTED })
}

/** Whether a string with this content names the JSON value after it (`DANGLING_NAME`). */
function namesNext(content: string): boolean {
  const match = DANGLING_NAME.exec(content.slice(-DANGLING_SPAN))
  return match !== null && isProseCredential(match[1], match[3] !== undefined)
}

/**
 * Reads the JSON string opening at `open` in `text`, to its closing quote. It never spans a line:
 * one reaching a line end or the text end is no string (not `closed`), and stops there.
 */
function readJsonString(text: string, open: number): JsonString {
  let valid = true
  for (let i = open + 1; i < text.length; i += 1) {
    const char = text.charAt(i)
    if (char === QUOTE) {
      const fits = STRING_FOLLOWERS.includes(text.charAt(skipSpace(text, i + 1)))
      return { end: i + 1, valid, closed: true, fits }
    }
    if (char === NEWLINE) return { end: i, valid: false, closed: false, fits: false }
    if (char === BACKSLASH) {
      const letter = text.charAt(i + 1)
      const digits = text.slice(i + SIMPLE_ESCAPE_LENGTH, i + UNICODE_ESCAPE_END)
      if (letter === 'u' && UNICODE_DIGITS_AT.test(digits)) i += UNICODE_ESCAPE_END - 1
      // A backslash ending the text takes nothing, and the string never closes.
      else if (SIMPLE_ESCAPES.includes(letter)) i += 1
      else valid = false
    } else if (char.charCodeAt(0) < FIRST_PRINTABLE) valid = false
  }
  return { end: text.length, valid: false, closed: false, fits: false }
}

/** Whether `frame` takes a value next: after a `:` or `,`, or first in an array. */
function takesValue(frame: Frame): boolean {
  return frame.expect === 'value' || (!frame.object && frame.expect === 'first')
}

/** Adds a value to `frame`, valid where it takes one and `ok`: next comes a `,` or its close. */
function addValue(frame: Frame, ok: boolean): void {
  frame.valid &&= ok && takesValue(frame)
  frame.expect = 'next'
}

/**
 * Closes `frames`' innermost container with the bracket at `at`, if it is that container's kind
 * (other closing brackets are no JSON, and close nothing): `scan` records where it ends and
 * whether it is a valid document.
 */
function closeFrame(frames: Frame[], at: number, object: boolean, scan: JsonScan): void {
  const frame = frames[frames.length - 1]
  if (frame.object !== object) {
    frame.valid = false
    return
  }
  frames.pop()
  const ok = frame.valid && (frame.expect === 'first' || frame.expect === 'next')
  scan.ends[frame.open] = at + 1
  scan.valid[frame.open] = ok ? 1 : 0
  const parent = frames.at(-1)
  if (parent !== undefined) parent.valid &&= ok
}

/** Reads a `:` or `,` in `frame`: valid after a key, or after a value. */
function readPunctuation(frame: Frame, char: string): void {
  if (char === ':' && frame.expect === 'colon') frame.expect = 'value'
  else if (char === ',' && frame.expect === 'next') frame.expect = frame.object ? 'key' : 'value'
  else frame.valid = false
}

/**
 * The JSON in `text`, in one pass whatever its brackets (`JsonScan`): outside every bracket it
 * reads only the next `{` or `[`, which opens a container; inside one, it reads JSON, and a
 * container whose content is no JSON (a bracket in a log line) still holds any container in it
 * that is. A quote that opens no string is skipped, and so is every quote before where reading
 * from it stopped (`stray`): those are escaped in it, so a string from them stops there too.
 */
function readJson(text: string): JsonScan {
  const strings: number[] = []
  const scan: JsonScan = {
    ends: new Int32Array(text.length),
    keys: new Uint8Array(text.length),
    valid: new Uint8Array(text.length),
    strings,
  }
  const frames: Frame[] = []
  let stray = 0
  let i = 0
  while (i < text.length) {
    const char = text.charAt(i)
    const frame = frames.at(-1)
    if (char === '{' || char === '[') {
      if (frame !== undefined) addValue(frame, true)
      frames.push({ open: i, object: char === '{', valid: true, expect: 'first' })
      i += 1
    } else if (frame === undefined || JSON_SPACE.includes(char)) i += 1
    else if (char === '}' || char === ']') {
      closeFrame(frames, i, char === '}', scan)
      i += 1
    } else if (char === ':' || char === ',') {
      readPunctuation(frame, char)
      i += 1
    } else if (char === QUOTE) {
      const string = i < stray ? undefined : readJsonString(text, i)
      if (string === undefined || !string.fits) {
        frame.valid = false
        // A string closed by a quote that something follows it cannot: the quote may open one.
        if (string !== undefined) stray = string.closed ? string.end - 1 : string.end
        i += 1
        continue
      }
      strings.push(i)
      scan.ends[i] = string.end
      if (frame.object && (frame.expect === 'first' || frame.expect === 'key')) {
        scan.keys[i] = 1
        frame.valid &&= string.valid
        frame.expect = 'colon'
      } else addValue(frame, string.valid)
      i = string.end
    } else {
      let end = i + 1
      while (end < text.length && !SCALAR_BREAK.includes(text.charAt(end))) end += 1
      scan.ends[i] = end
      addValue(frame, JSON_SCALAR.test(text.slice(i, end)))
      i = end
    }
  }
  return scan
}

/**
 * The first value after `start` in the JSON document of `json` ending at `end` that is no key,
 * past any punctuation: a string that closes its container still names what follows it, the next
 * element or the next key's value (`{"a": {"b": "token: pwd:"}, "c": "S3CRET"}`); undefined at
 * the end.
 */
function nextJsonValue(
  text: string,
  json: JsonScan,
  start: number,
  end: number,
): ProseValue | undefined {
  let i = start
  for (;;) {
    while (i < end && VALUE_GAP.includes(text.charAt(i))) i += 1
    if (i === end) return undefined
    if (json.keys[i] === 0) return { start: i, end: json.ends[i], json: true }
    i = json.ends[i]
  }
}

/**
 * Reads the JSON document [start, end) of `read`, its strings from `json.strings[first]` on: the
 * value after a string that names it (`namesNext`, a credential key, or JSON in it ending in a
 * name) loses the content of every string in it that is no key, nested ones too, so the document
 * stays valid; a hidden string that names a value hides that one too (a chain). `carried` (a name
 * before the document named it) hides every such string in it. Scalars stay, as the readings above
 * keep them (`{"a": "token:", "b": 1}`). Each string is read on as a layer of its own. Returns
 * whether a string in it names what follows the document.
 */
function walkJson(
  read: LayerRead,
  start: number,
  end: number,
  carried: boolean,
  first: number,
): boolean {
  const { layer, json, edits } = read
  let hideStart = start
  let hideEnd = carried ? end : start
  let dangles = false
  for (let s = first; s < json.strings.length && json.strings[s] < end; s += 1) {
    const at = json.strings[s]
    const stop = json.ends[at]
    const key = json.keys[at] === 1
    if (at >= hideStart && at < hideEnd && !key) hideRange(layer, at + 1, stop - 1, edits)
    const content = stringLayer(layer, { start: at, end: stop, json: true })
    const inner = analyze(content, edits, read.decoded)
    if (inner || namesNext(content.text) || (key && isCredentialName(content.text))) {
      const value = nextJsonValue(layer.text, json, stop, end)
      if (value === undefined) dangles = true
      else {
        hideStart = value.start >= hideEnd ? value.start : Math.min(hideStart, value.start)
        hideEnd = Math.max(hideEnd, value.end)
      }
    }
  }
  return dangles
}

/**
 * Reads each JSON document in the text of `read` (`walkJson`). One ending in a name names what
 * comes next: the next document, or else the next word, which is hidden. Returns whether the last
 * document names what follows the text.
 */
function walkEmbedded(read: LayerRead): boolean {
  const { layer, json, edits } = read
  const { text } = layer
  let named = false
  let first = 0
  let i = 0
  while (i < text.length) {
    if (json.valid[i] === 1) {
      while (first < json.strings.length && json.strings[first] < i) first += 1
      named = walkJson(read, i, json.ends[i], named, first)
      i = json.ends[i]
    } else if (named && !JSON_SPACE.includes(text.charAt(i))) {
      let end = i + 1
      while (end < text.length && !JSON_SPACE.includes(text.charAt(end))) end += 1
      hideRange(layer, i, end, edits)
      named = false
      i = end
    } else i += 1
  }
  return named
}

/**
 * Reads `layer` for the structure pass, and returns whether JSON in it ends in a name, which names
 * what follows it. A JSON string is read for its content. Other text is read for each JSON document
 * in it (`walkEmbedded`), and unless it is one: for prose values where it is URL-decoded
 * (`decoded`) or holds an `is` in a case the readings above don't read (`ANY_CASE_IS`), which they
 * read the text as written for; and URL-decoded once, unless it already is (text encoded twice is
 * not decoded twice).
 */
function analyze(layer: Tracked, edits: Edit[], decoded: boolean): boolean {
  const { text } = layer
  const start = skipSpace(text, 0)
  if (text.charAt(start) === QUOTE) {
    const string = readJsonString(text, start)
    if (string.valid && skipSpace(text, string.end) === text.length) {
      const content = stringLayer(layer, { start, end: string.end, json: true })
      return analyze(content, edits, decoded) || namesNext(content.text)
    }
  }
  const json = readJson(text)
  const whole = json.valid[start] === 1 && skipSpace(text, json.ends[start]) === text.length
  if (!whole) {
    const lowered = text.replace(ANY_CASE_IS, 'is')
    if (decoded || lowered !== text) {
      for (const value of proseValues(lowered, false))
        hideRange(layer, value.start, value.end, edits)
    }
  }
  let named = walkEmbedded({ layer, json, edits, decoded })
  if (!whole && !decoded && URL_ESCAPED.test(text)) {
    named = analyze(urlLayer(layer), edits, true) || named
  }
  return named
}

/** The source ranges the structure pass hides in `text`, merged; it reads chains (`chainScan`). */
function structureEdits(text: string): Edit[] {
  const edits: Edit[] = []
  chainScan.on = true
  try {
    analyze(source(text), edits, false)
  } finally {
    chainScan.on = false
  }
  return mergeEdits(edits)
}

// --- Header tuples: `[["x-api-key", "S3CRET"]]` ------------------------------------------------
//
// fetch also takes `headers` as `[name, value]` pairs, which JSON.stringify writes as
// `[["x-api-key","S3CRET"]]`: no reading above sees a name before that value. A two-element array
// whose first element is a credential name (`isCredentialName`) loses its second element's string
// content, its quotes kept, double- or single-quoted, at any escape level (each quote's level read
// from the backslashes before it, as `JSON_KEY` reads a key's). Like the structure pass, its
// ranges join the result through `hideUnshown`, so `redactPatterns` stays 0.51.1's passes; the
// result's closed tuples are then read again, so a value an earlier pass hid in part
// (`"Bearer [redacted]"`) becomes one marker.

// JSON whitespace, as written or escaped at any level (a pretty-printed tuple in a JSON string).
const TUPLE_GAP = String.raw`(?:[ \t\r\n]|\\+[nrt])*`
// A `[`, a quoted name and a comma. Groups: the backslash run before the name's opening quote, the
// quote, the name, the run before its closing quote. Starts only at a `[`, and a name runs to the
// next quote or backslash, so no two starts read the same name.
const TUPLE_NAME = new RegExp(
  String.raw`\[${TUPLE_GAP}(\\*)(["'])([^"'\\\n]+)(\\*)\2${TUPLE_GAP},${TUPLE_GAP}`,
  'g',
)
// A third element after a closed value: the array is no `[name, value]` tuple.
const TUPLE_MORE = new RegExp(String.raw`${TUPLE_GAP},`, 'y')

/**
 * Where the content of the tuple value whose `quote` opens at `open`, after `run` backslashes,
 * ends, and where the value ends: past the quote closing it (a `"` of its level, a `'` after as
 * many backslashes), or -1 when none does and it runs to a line end, the text end, or a `"` of a
 * lower level (the string around it closed).
 */
function tupleValueEnd(
  text: string,
  open: number,
  quote: string,
  run: number,
): readonly [number, number] {
  const level = quoteLevel(run)
  let slashes = 0
  for (let i = open + 1; i < text.length; i += 1) {
    const char = text.charAt(i)
    if (char === BACKSLASH) {
      slashes += 1
      continue
    }
    if (char === NEWLINE) return [i, -1]
    if (char === QUOTE) {
      const found = quoteLevel(slashes)
      if (quote === QUOTE && found === level) return [i - run, i + 1]
      if (found < level) return [i - slashes, -1]
    } else if (char === quote && slashes === run) return [i - run, i + 1]
    slashes = 0
  }
  return [text.length, -1]
}

/** Whether a `,` (past any gap) follows a closed value ending at `end`: a third element. */
function hasThirdElement(text: string, end: number): boolean {
  TUPLE_MORE.lastIndex = end
  return TUPLE_MORE.test(text)
}

/**
 * The ranges of each credential tuple's value content in `text` (see above). A value that never
 * closes is hidden to where it stops, unless `closedOnly`.
 */
function tupleEdits(text: string, closedOnly = false): Edit[] {
  const edits: Edit[] = []
  TUPLE_NAME.lastIndex = 0
  for (let tuple = TUPLE_NAME.exec(text); tuple; tuple = TUPLE_NAME.exec(text)) {
    const [match, open, quote, name, close] = tuple
    const paired =
      quote === QUOTE
        ? quoteLevel(open.length) === quoteLevel(close.length)
        : open.length === close.length
    if (!paired || !isCredentialName(name)) continue
    const value = tuple.index + match.length + open.length
    if (backslashRun(text, tuple.index + match.length) !== open.length) continue
    if (text.charAt(value) !== quote) continue
    const [contentEnd, end] = tupleValueEnd(text, value, quote, open.length)
    if (end === -1 ? closedOnly : hasThirdElement(text, end)) continue
    if (contentEnd > value + 1) edits.push({ start: value + 1, end: contentEnd, text: REDACTED })
    TUPLE_NAME.lastIndex = Math.max(end, contentEnd)
  }
  return edits
}

/**
 * Hides every source character either reading hides (see the top of this module): main's regex
 * passes on the raw text, and the normalized pass around them (header names and escaped names
 * first, then every credential name on their output). The result of the second reading is kept,
 * and any character it still shows that the first hides becomes a marker, so the result never
 * hides less than main's passes do. Where the first normalized pass hides nothing and main's
 * passes read every container as the normalized reading does, the second reading starts from
 * main's result, so it needs no markers. A text where either reading met a shape of #512 or #513
 * (`chainScan`) is read once more as the second reading, those shapes read further, and that
 * result is kept with any character it shows that the result before hides becoming a marker: a
 * value read further can end before a later name's value that was hidden, which then stays shown.
 */
function readText(text: string): Tracked {
  chainScan.met = false
  const raw = source(text)
  const first = redactNormalized(raw, false)
  // The normalized pass met a value after `is`, so it reads differently with `chainScan.on`.
  const afterIs = chainScan.met
  const main = patternPasses(raw)
  const deeperToo = !containerScan.disagreed
  const read =
    first === raw && deeperToo
      ? redactNormalized(main, true)
      : hideUnshown(
          redactNormalized(patternPasses(first, true), true),
          shownBefore(main, text.length),
        )
  if (!chainScan.met) return read
  const again = chainedReading(raw, afterIs ? undefined : first)
  return hideUnshown(again, shownBefore(read, text.length))
}

/**
 * `readText`'s result, with every source character the structure pass (`structureEdits`) or the
 * header-tuple pass (`tupleEdits`) hides also hidden: a marker where the result still shows it, or
 * where that leaves a JSON document invalid, each string or scalar it is in, whole. Each closed
 * credential tuple's value in that result then becomes one marker.
 */
function redactText(text: string): string {
  const read = readText(text)
  const hidden = apply(source(text), mergeEdits([...structureEdits(text), ...tupleEdits(text)]))
  const out = hideUnshown(read, shownBefore(hidden, text.length)).text
  return splice(out, tupleEdits(out, true))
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
