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
// the main thread inside every patched console.warn/error, linear in its input: about 230 ms per
// MB in the worst shape measured (`%22 ` repeated, each run decoded and redacted on its own), so
// up to ~35 ms at this cap. At most 7,900 characters are kept, so a larger scan only costs time.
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
const SPACE = ' '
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
 * in strings don't count, and a lower-level quote (the string around it closed) ends it. A
 * `json` value is a prose value in a string of a JSON document, so its first level-0 quote closes
 * that string and ends it too.
 */
function scanContainer(text: string, start: number, level: number, json = false): number {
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
        if (json) return i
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
    // A quote of this level: the close run less any escaped backslashes ending the name.
    const quote = `${BACKSLASH.repeat(2 ** level - 1)}"`
    out += `${text.slice(last, valueStart)}${quote}${REDACTED}${quote}`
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
 * The redacted form of a quoted HTML value, or undefined to keep it: one holding only spaces, or,
 * unless the tag is `bare` (in no JSON string), a double-quoted one whose opening quote may close a
 * JSON string. A value with no closing quote is redacted only as far as `unclosedValueEnd`.
 */
function redactHtmlValue(
  quote: string,
  value: string,
  close: string,
  bare: boolean,
): string | undefined {
  if (!bare && quote === QUOTE && AFTER_JSON_STRING.test(value.charAt(skipSpace(value, 0)))) {
    return undefined
  }
  const end = close === '' ? unclosedValueEnd(value) : value.length
  if (value.slice(0, end).trim() === '') return undefined
  return `${quote}${REDACTED}${value.slice(end)}${close}`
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
function redactHtml(text: string): string {
  return text.replace(HTML_TAG, (tag) => {
    if (![...tag.matchAll(HTML_NAME_ATTR)].some((attr) => isCredentialName(attr[2]))) return tag
    const bare = isBareTag(tag)
    const pattern = bare ? BARE_HTML_VALUE_ATTR : HTML_VALUE_ATTR
    return tag.replace(pattern, (attr: string, prefix: string, ...groups: string[]) => {
      const [doubleOpen, doubleValue, doubleClose, singleOpen, singleValue, singleClose] = groups
      const value =
        doubleOpen === undefined
          ? redactHtmlValue(singleOpen, singleValue, singleClose, bare)
          : redactHtmlValue(doubleOpen, doubleValue, doubleClose, bare)
      return value === undefined ? attr : `${prefix}${value}`
    })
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
    // A double quote then `:` after the name closes a JSON key.
    const found = json
      ? valuesInJson(text, start, match[3] === QUOTE && match[4] === ':')
      : valuesAsProse(text, start)
    for (const value of found) {
      values.push(value)
      PROSE_NAME.lastIndex = value.end
    }
  }
  return values
}

/**
 * `text` with each value replaced, as a JSON string where it is one; a value starting inside the
 * one before it is already gone.
 */
function replaceValues(text: string, values: readonly ProseValue[]): string {
  let out = ''
  let last = 0
  for (const value of values) {
    if (value.start < last) continue
    out += text.slice(last, value.start) + (value.json ? JSON_REDACTED : REDACTED)
    last = value.end
  }
  return out + text.slice(last)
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
 * Prose values read as prose throughout. A JSON document that reading would leave invalid loses
 * every string or scalar (keys too) the prose reading touched, whole, as `"[redacted]"`, so it
 * hides at least as much and stays valid; elsewhere its values are read inside its JSON strings.
 * Both lists are sorted, so the sort only merges two runs; a JSON-aware value starting where a
 * hidden token does is that same token (a container value starts at its bracket).
 */
function redactProse(text: string): string {
  const prose = proseValues(text, false)
  const read = replaceValues(text, prose)
  if (!isJson(text) || isJson(read)) return read
  const hidden = overlapping(jsonTokens(text), prose)
  const values = [...hidden, ...proseValues(text, true)].sort((a, b) => a.start - b.start)
  return replaceValues(text, values)
}

// --- Token shapes and query pairs -------------------------------------------------------------

// A credential header line: everything after the separator to the end of the line. Group 1 is the
// header name. It starts at a word boundary or right after a one-letter escape (`x\nCookie:`, where
// the escape letter leaves no boundary, #529), and the space before its separator may be written
// as a JSON escape (`\t`, `\u0009`, `\u0020`: #526, #532).
const HEADER_LINE =
  /(?:\b|(?<=\\[bfnrt]))(proxy-authorization|authorization|set-cookie|cookie|x-api-key)(?:[ \t]|\\t|\\u00(?:09|20)){0,8}[:=][^\n]*/gi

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
function redactHeaderLines(text: string): string {
  let out = ''
  let last = 0
  for (const line of text.matchAll(HEADER_LINE)) {
    const start = line.index
    if (start < last) continue
    out += `${text.slice(last, start)}${line[1]}: ${REDACTED}`
    last = headerLineEnd(text, start, start + line[0].length)
  }
  return out + text.slice(last)
}

/**
 * Credential header lines, redacted to their line end. In a JSON document (`json`) a header starts
 * inside a string (no JSON token outside one holds its name) and its line runs past that string's
 * closing quote, so the string is closed right after `name: [redacted]` and every later string or
 * scalar on the line becomes `"[redacted]"`: it hides as much and stays valid (#518). A key there
 * (the header's own string too) loses its value whole, as `"[redacted]"`, however many lines it
 * spans, since the key pass can't find a key once it is hidden (#530, #531); a header in that value
 * is already gone. A header follows no backslash in valid JSON but that of a whole one-letter
 * escape (`\a`, `\c`, `\p`, `\s`, `\x` are no escapes), so its string never ends in a cut escape.
 */
function redactHeaders(text: string, json: boolean): string {
  if (!json) return redactHeaderLines(text)
  const lines = [...text.matchAll(HEADER_LINE)]
  if (lines.length === 0) return text
  const tokens = jsonTokens(text)
  let out = ''
  let last = 0
  let t = 0
  for (const line of lines) {
    const start = line.index
    if (start < last) continue
    const end = start + line[0].length
    // The string the header starts in, then each token after it up to the line end; a key's
    // value goes whole.
    while (tokens[t].end <= start) t += 1
    out += `${text.slice(last, start)}${line[1]}: ${REDACTED}${QUOTE}`
    last = tokens[t].end
    for (t += 1; ; t += 1) {
      const value = keyValueStart(text, last)
      if (value !== -1) {
        out += `${text.slice(last, value)}${JSON_REDACTED}`
        last = jsonValueEnd(text, value, 0)
        while (t < tokens.length && tokens[t].start < last) t += 1
      }
      if (t === tokens.length || tokens[t].start >= end) break
      out += `${text.slice(last, tokens[t].start)}${JSON_REDACTED}`
      last = tokens[t].end
    }
  }
  return out + text.slice(last)
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/(\bBearer\s{1,8})[A-Za-z0-9\-._~+/]+=*/gi, `$1${REDACTED}`],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, REDACTED],
  // Starts only where a base64url run starts: `eyJ-eyJ-…` would otherwise rescan the run per `-`.
  [/(^|[^\w-])eyJ[\w-]+\.[\w-]+\.[\w-]+/g, `$1${REDACTED}`],
]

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
// A hex run as the hex pass read it before #534, with no tail.
const HEX_DIGITS = /\b[0-9a-f]{32,}\b/gi
// Long runs of base64/base64url characters that mix digits and both letter cases: random-looking
// enough to be a key, unlike a long word or a kebab-case path segment.
const BASE64_RUN = new RegExp(`${RUN_PREFIX}[A-Za-z0-9+_-]{32,}={0,2}`, 'g')
// Where a hex run's tail starts: hex digits and the escape before them hold no `+` or `-`.
const TAIL_START = /[+-]/
// Every word some pass reads a credential by, anywhere in a tail: the credential words and name
// parts (`pass` for `password`, `sig` for `signature`, `auth`, `key`), the prose suffixes (`pwd`,
// `sid`, `jwt`, `otp`), `code`, `Bearer`, and the HTML attributes a tag's value is found by. Over-
// matching only keeps a tail visible, as every tail was before #534.
const TAIL_NAME =
  /token|secret|pass|credential|sig|session|cookie|csrf|xsrf|key|auth|sid|pwd|jwt|otp|code|bearer|name|type|id|value|content/i

/** Whether a hex run's `tail` (from its `+` or `-`) holds a word some pass reads a credential by. */
const namesSomething = (tail: string): boolean => TAIL_NAME.test(tail)

/**
 * The end of a hex run that stays: its tail (from its first `+` or `-`, padding included) when it
 * holds a name (`namesSomething`) or comes right before a `+` (`plusNext`), else nothing. Such a
 * tail is read as before #534: a name can be the key of a value after it (`<hex>+password=…`), or
 * be read by a pass over the text around an encoded run (`%22<hex>-xsid hunter2`), and the marker
 * would leave that value without its name; in a decoded form run a space is a `+` in that text,
 * across which the base64 pass reads the tail and the token after it as one run (#534 review). A
 * hex run inside a kept tail is still hidden on its own (`<hex>-session-<hex>`).
 */
function keptTail(run: string, plusNext: boolean): readonly [string, string] {
  const start = run.search(TAIL_START)
  if (start === -1 || (!plusNext && !namesSomething(run.slice(start)))) return ['', '']
  const tail = run.slice(start)
  return [tail, tail.replace(HEX_DIGITS, REDACTED)]
}

const looksRandom = (run: string): boolean =>
  /[0-9]/.test(run) && /[a-z]/.test(run) && /[A-Z]/.test(run)
// A one-letter JSON escape (`\n`, `\t`, `\r`, `\b`, `\f`).
const ESCAPE_LETTER = /^[bfnrt]/

/**
 * A redacted run with the backslashes before it. In captured JSON (`json`) an odd backslash run
 * before an escape letter is the text's own escape, a control character and never part of a
 * token, so it stays. Any other run goes with the token: it is a literal backslash (outside JSON
 * the letter after one starts the token, as main hid it), a `\u` escape whose digits are in the
 * run, or an escape a JSON level down, and on its own it would escape the `[` of the redaction.
 */
function redactRun(match: string, slashes: string, json: boolean): string {
  const escape =
    json && slashes.length % 2 === 1 ? ESCAPE_LETTER.exec(match.slice(slashes.length)) : null
  return escape ? `${slashes}${escape[0]}${REDACTED}` : REDACTED
}

/**
 * Redacts each `pattern` run (group 1 its backslashes, group 2 a `%XX` escape it starts in) that
 * `secret` accepts, but for the end of it that `kept` returns (as written, then as shown); the
 * `%XX` escape goes with a redacted run (#542). Backslash escapes count only
 * when the captured text was JSON (`captured`) too: an earlier pass that replaces the invalid part
 * of a document leaves JSON whose backslashes were literal as captured, so the letter after one
 * still starts the token. Whether `text` is JSON is read once per pass, so the pass stays linear.
 * In a JSON document a number holding a run is replaced whole, as `"[redacted]"`: a run is only
 * part of a number (`-`, `1.`, `E+5` around it), and those parts left beside the marker would not
 * be JSON (#520). Runs in strings are replaced as before.
 */
function redactRuns(
  text: string,
  pattern: RegExp,
  secret: (run: string) => boolean,
  captured: boolean,
  kept: (run: string, next: string) => readonly [string, string] = () => ['', ''],
): string {
  const json = captured && isJson(text)
  const replace = (input: string): string =>
    input.replace(
      pattern,
      (match, slashes: string, escape: string | undefined, offset: number, whole: string) => {
        const run = match.slice(slashes.length + (escape ?? '').length)
        if (!secret(run)) return match
        const [end, shown] = kept(run, whole.charAt(offset + match.length))
        return `${redactRun(match.slice(0, match.length - end.length), slashes, json)}${shown}`
      },
    )
  if (!json) return replace(text)
  const numbers = jsonTokens(text).filter((token) => {
    const scalar = text.slice(token.start, token.end)
    return text.charAt(token.start) !== QUOTE && replace(scalar) !== scalar
  })
  return replace(replaceValues(text, numbers))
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
function redactPlainText(text: string, form = false): string {
  const captured = isJson(text)
  const kept = (run: string, next: string): readonly [string, string] =>
    keptTail(run, form && next === SPACE)
  let out = redactHeaders(text, captured)
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement)
  // JSON fields keep `"code": "E_X"` (credential names only); query pairs also scrub `code=`.
  out = redactJson(redactHtml(out)).replace(QUERY_PAIR, (pair, before: string, name: string) =>
    isSensitiveParamName(name) ? `${before}${name}=${REDACTED}` : pair,
  )
  out = redactRuns(redactProse(out), HEX_RUN, () => true, captured, kept)
  return redactRuns(out, BASE64_RUN, looksRandom, captured)
}

// A run of percent-encoded, unreserved and `+` characters (group 2; group 1 is the character
// before it, a stray `%` included, so a run is never rescanned). One holding an encoded quote may
// be URL-encoded JSON.
const ENCODED_RUN = /(^|[^\w.~!*'()+-])((?:%[0-9A-Fa-f]{2}|[\w.~!*'()+-])+)/g
const ENCODED_QUOTE = /%22/i
const PLUS = /\+/g
// A run of 32 or more hex characters as written (group 1) and the base64 tail after it that the
// hex pass takes (group 2, its characters written or as their `%XX` escapes; a run it reads
// writes no `%2B`), matched only from the run's start, so a run is never rescanned.
const HEX_THEN_TAIL =
  /(?<![0-9A-Fa-f])([0-9A-Fa-f]{32,})([+-](?:[A-Za-z0-9+_-]|%(?:3[0-9]|[46][1-9A-Fa-f]|[57][0-9Aa]|5[Ff]|2[Dd]))*)/g
const WRITTEN_PLUS = /%2B/i
const ENCODED_SPACE = /%20/g
const ENCODED_PLUS = /%2B/g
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
 * run with nothing to redact, or that does not decode, is kept as written. In a run that writes
 * no `%2B` of its own, every `+` in the base64 tail of a hex run decodes as a plus, so the hex pass
 * takes the whole tail as the base64 pass would (#535); every `%2B` the re-encoding writes is then
 * one of those, so it comes back as a `+` and a later pass still reads the tail with the hex run.
 * A run that writes `%2B` keeps every `%2B` as written (`sid%2Bx=` stays one name), and a tail
 * holding a name (`namesSomething`) decodes as before, so `+Bearer+…` or `+mypwd+…` is still read
 * with spaces. In a JSON document a run after a JSON escape leaves the escape whole
 * (`escapeBefore`).
 */
function redactEncoded(text: string): string {
  const json = isJson(text)
  const plusTail = (match: string, hex: string, tail: string): string =>
    namesSomething(decodeURIComponent(tail)) ? match : hex + tail.replace(PLUS, '%2B')
  return text.replace(ENCODED_RUN, (run, before: string, encoded: string, offset: number) => {
    if (!ENCODED_QUOTE.test(encoded)) return run
    const form = encoded.includes('+')
    const tailPlus = form && !WRITTEN_PLUS.test(encoded)
    const spaced = (tailPlus ? encoded.replace(HEX_THEN_TAIL, plusTail) : encoded).replace(
      PLUS,
      ' ',
    )
    let decoded: string
    try {
      decoded = decodeURIComponent(spaced)
    } catch {
      return run
    }
    const clean = redactPlainText(decoded, form)
    if (clean === decoded) return run
    const reencoded = encodeURIComponent(clean)
    // In valid JSON an odd backslash run before a run character escapes it (`\b`, `\f`, `\n`,
    // `\r`, `\t`, `\u`): no other run character may follow one.
    const escaped = json && backslashesBefore(text, offset + before.length) % 2 === 1
    const spaces = form ? reencoded.replace(ENCODED_SPACE, '+') : reencoded
    const written = tailPlus ? spaces.replace(ENCODED_PLUS, '+') : spaces
    return `${escaped ? escapeBefore(encoded, clean) : before}${written}`
  })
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
function hideEscapedHex(text: string, pattern: RegExp, width: number, marker: string): string {
  let quote = 0
  return text.replace(pattern, (match, slashes: string | undefined, escape: string | undefined) => {
    if (slashes === undefined || escape === undefined) {
      quote = match.length / width - 1
      return match
    }
    const run = slashes.length / width
    // Encoded digits (`%31`) read as the digits they encode.
    const hex = decodeURIComponent(match.slice(slashes.length + escape.length))
    return endsInEscape(run, quote) && !partOfEscape(escape) && !keptAsNumber(escape, run, hex)
      ? `${slashes}${escape}${marker}`
      : match
  })
}

/**
 * Hides the hex digits of each run after an escape, keeping the escape (`\n[redacted]`,
 * `\u0020[redacted]`, or `%5Cn%5Bredacted%5D` in URL-encoded text): the last backslash is an
 * escape only after an even run of them, or one JSON level down (`endsInEscape`); a run that could
 * be a JSON number one level down after a `\u` or nested escape stays (`keptAsNumber`). A final
 * pass over the finished output, it only rewrites hex digits still visible there, so it never
 * shows anything the passes before it hid (#527).
 */
function redactEscapedHex(text: string): string {
  const plain = hideEscapedHex(text, ESCAPED_HEX, 1, REDACTED)
  return hideEscapedHex(
    plain,
    URL_ESCAPED_HEX,
    ENCODED_BACKSLASH_LENGTH,
    encodeURIComponent(REDACTED),
  )
}

function redactText(text: string): string {
  return redactEscapedHex(redactPlainText(redactEncoded(text)))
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
