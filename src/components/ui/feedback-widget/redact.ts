// Pure redaction helpers for feedback capture. Everything the capture module records passes
// through here before it is stored, so a report never carries credentials even if the owner
// forgets to look at it before sending.
//
// Every pass is linear in its input. JSON is read by a hand-written scanner, not a regex. Each
// remaining regex either starts only at the beginning of a run (a captured non-run character or
// `^` before it, so no two starts rescan the same run) or has bounded, non-overlapping
// quantifiers. `redactSecrets` also caps its input, and capture redacts only a window of it.

export const REDACTED = '[redacted]'

const UNPARSEABLE_URL = '[unparseable url]'
// Fallback origin for resolving relative URLs; only the path and query are ever kept.
const DEFAULT_BASE = 'http://localhost'

// Safety net for direct callers; capture never hands over more than REDACT_WINDOW × its limit.
const MAX_REDACT_INPUT = 1_000_000
// Raw characters redacted per character kept: redaction can collapse a long value into
// `[redacted]`, so more raw text than the limit is scanned to fill it.
const REDACT_WINDOW = 4
// How far a cut walks back looking for the end of the previous token before it cuts hard.
const MAX_TOKEN_LOOKBACK = 512
// Levels of JSON inside a JSON string that are decoded; deeper escaped text is redacted whole.
const MAX_JSON_STRING_DEPTH = 4

// Credential words matched anywhere in a name. `code` is separate: JSON error bodies carry
// `"code": "E_X"`, so only query-string names count it.
const NAME_WORDS: readonly string[] = [
  'token',
  'key',
  'secret',
  'password',
  'passwd',
  'credential',
  'signature',
  'session',
  'auth',
  'cookie',
]
// Short words that would over-match as substrings (`design`, `passenger`), so they only count as
// a whole part of a name: split on any non-alphanumeric run (`-`, `_`, `.`, `[`, `]`) or a
// camelCase boundary (`X-Amz-Sig`, `user[pwd]`, `userPwd`, `access_pass`).
const SHORT_WORDS: ReadonlySet<string> = new Set(['sig', 'sid', 'pass', 'pwd', 'jwt', 'otp'])
const NAME_PART_SEPARATOR = /[^a-z\d]+/

function nameParts(name: string): string[] {
  return name
    .replace(/%5[BD]/gi, '.')
    .replace(/([a-z\d])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(NAME_PART_SEPARATOR)
}

/** True for a name that carries a credential (`code` excluded: see `isSensitiveParamName`). */
function isCredentialName(name: string): boolean {
  const lower = name.toLowerCase()
  return (
    NAME_WORDS.some((word) => lower.includes(word)) ||
    nameParts(name).some((part) => SHORT_WORDS.has(part))
  )
}

// --- JSON: a tolerant, linear scanner that works on the text in place ---------------------------

const QUOTE = '"'
const BACKSLASH = '\\'
const NEWLINE = '\n'
const JSON_SPACE = ' \t\r\n'
const SCALAR_STOP = /[\s,"[\]{}]/

interface StringSpan {
  readonly end: number
  readonly closed: boolean
}

/** The JSON string opening at `start`. A string left open ends at the line break (or text end). */
function scanString(text: string, start: number): StringSpan {
  for (let i = start + 1; i < text.length; i += 1) {
    const char = text.charAt(i)
    if (char === BACKSLASH) i += 1
    else if (char === QUOTE) return { end: i + 1, closed: true }
    else if (char === NEWLINE) return { end: i, closed: false }
  }
  return { end: text.length, closed: false }
}

function skipSpace(text: string, start: number): number {
  let i = start
  while (i < text.length && JSON_SPACE.includes(text.charAt(i))) i += 1
  return i
}

/** End of the object or array opening at `start`; brackets in strings don't count. */
function scanContainer(text: string, start: number): number {
  let depth = 0
  let i = start
  while (i < text.length) {
    const char = text.charAt(i)
    if (char === QUOTE) {
      i = scanString(text, i).end
      continue
    }
    if (char === '{' || char === '[') depth += 1
    else if (char === '}' || char === ']') {
      depth -= 1
      if (depth === 0) return i + 1
    }
    i += 1
  }
  return text.length
}

/** End of the JSON value at `start` (equal to `start` when there is none). Open values run on. */
function jsonValueEnd(text: string, start: number): number {
  const char = text.charAt(start)
  if (char === QUOTE) return scanString(text, start).end
  if (char === '{' || char === '[') return scanContainer(text, start)
  let i = start
  while (i < text.length && !SCALAR_STOP.test(text.charAt(i))) i += 1
  return i
}

/** A JSON string literal holding escaped quotes, decoded and rescanned for credential keys. */
function redactJsonString(literal: string, depth: number): string {
  if (depth >= MAX_JSON_STRING_DEPTH) return `"${REDACTED}"`
  let decoded: string
  try {
    decoded = String(JSON.parse(literal))
  } catch {
    return literal
  }
  const redacted = redactJson(decoded, depth + 1)
  return redacted === decoded ? literal : JSON.stringify(redacted)
}

/**
 * Every `"key": value` whose key is credential-named loses its whole value, whatever its type or
 * nesting; keys under harmless ones are found at any depth because the scan never skips them.
 */
function redactJson(text: string, depth: number): string {
  let out = ''
  let last = 0
  let start = text.indexOf(QUOTE)
  while (start !== -1) {
    const string = scanString(text, start)
    let resume = string.end
    const colon = skipSpace(text, string.end)
    if (string.closed && text.charAt(colon) === ':') {
      if (isCredentialName(text.slice(start + 1, string.end - 1))) {
        const valueStart = skipSpace(text, colon + 1)
        const end = jsonValueEnd(text, valueStart)
        if (end > valueStart) {
          out += `${text.slice(last, valueStart)}"${REDACTED}"`
          last = end
          resume = end
        }
      }
    } else if (string.closed && text.slice(start, string.end).includes('\\"')) {
      out += text.slice(last, start) + redactJsonString(text.slice(start, string.end), depth)
      last = string.end
    }
    start = text.indexOf(QUOTE, resume)
  }
  return out + text.slice(last)
}

// --- Prose: `name: value`, `name = value`, `name is value`, `name value` ------------------------

// A name ending in one of these is a credential before any separator, a bare space included
// (over-redaction like `token expired` is accepted).
const PROSE_SUFFIX = /(?:password|passwd|passphrase|token|secret|api[_-]?key|sid|pwd|jwt|otp)s?$/i
// Commoner words count only as a whole part of the name (`x-auth`, `userSession`, `keys`, never
// `author`, `monkey` or `keyboard`) and only before `:` or `=`, so `unique key prop` stays.
const PROSE_PARTS: ReadonlySet<string> = new Set([
  'pass',
  'sig',
  'session',
  'credential',
  'auth',
  'key',
  'sid',
  'pwd',
  'jwt',
  'otp',
])
// Group 1 is the character before the name (empty at the start), so a name always starts a run.
const PROSE_NAME =
  /(^|[^\w-])([\w-]+)['"]?(?:[ \t]{0,8}([:=])[ \t]{0,8}|[ \t]{1,8}(?:is[ \t]{1,8})?)/g
const PROSE_VALUE_STOP = /[\s,;&'"}\])]/

function isProseCredential(name: string, assigned: boolean): boolean {
  if (PROSE_SUFFIX.test(name)) return true
  return (
    assigned &&
    nameParts(name).some(
      (part) => PROSE_PARTS.has(part) || (part.endsWith('s') && PROSE_PARTS.has(part.slice(0, -1))),
    )
  )
}

/** End of the prose value at `start`: quoted (to its quote or line end), bracketed, or a word. */
function proseValueEnd(text: string, start: number): number {
  const first = text.charAt(start)
  if (first === '{' || first === '[') return scanContainer(text, start)
  if (first === '"' || first === "'") {
    for (let i = start + 1; i < text.length; i += 1) {
      const char = text.charAt(i)
      if (char === first) return i + 1
      if (char === NEWLINE) return i
    }
    return text.length
  }
  let i = start
  while (i < text.length && !PROSE_VALUE_STOP.test(text.charAt(i))) i += 1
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
    const quoted = text.charAt(start) === '"' || text.charAt(start) === "'"
    if (text.startsWith(REDACTED, quoted ? start + 1 : start)) continue
    // Group 3 is the `:` or `=` separator; it is absent for `name value` and `name is value`.
    if (!isProseCredential(match[2], match[3] !== undefined)) continue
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
const QUERY_PAIR = /(^|[^\w.[\]%-])([\w.[\]%-]+)=[^&\s"'#;]+/g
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

function redactText(text: string): string {
  let out = text
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement)
  // JSON fields keep `"code": "E_X"` (credential names only); query pairs also scrub `code=`.
  out = redactJson(out, 0).replace(QUERY_PAIR, (pair, before: string, name: string) =>
    isSensitiveParamName(name) ? `${before}${name}=${REDACTED}` : pair,
  )
  out = redactProse(out).replace(HEX_RUN, REDACTED)
  return out.replace(BASE64_RUN, (run) => (looksRandom(run) ? REDACTED : run))
}

export function isSensitiveParamName(name: string): boolean {
  return name.toLowerCase().includes('code') || isCredentialName(name)
}

/** `[redacted]` when `redactSecrets` finds something to scrub in `text`, else undefined. */
function scrubbed(text: string): string | undefined {
  return redactSecrets(text) === text ? undefined : REDACTED
}

/**
 * Path plus query of `input`, resolved against `base`; origin and hash are dropped and every
 * query value whose name looks like a credential becomes `[redacted]`.
 */
export function redactUrl(input: string, base: string = DEFAULT_BASE): string {
  let url: URL
  try {
    url = new URL(input, base)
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
  return pairs.length > 0 ? `${path}?${pairs.join('&')}` : path
}

/**
 * Scrubs secret-looking substrings (tokens, keys, credential headers and fields) out of free
 * text. Input past a generous cap is dropped unscanned and reported as truncated.
 */
export function redactSecrets(text: string): string {
  const head = cutAtTokenBoundary(text, MAX_REDACT_INPUT)
  const clean = redactText(head)
  if (head.length === text.length) return clean
  return `${clean}… [truncated ${text.length - head.length} chars]`
}

/**
 * Redacts at most `REDACT_WINDOW × max` raw characters of `text`, then keeps the first `max`
 * characters of the result, so the cost never scales with the size of `text`. The marker
 * counts what was cut before redaction plus what was cut after it.
 */
export function redactAndTruncate(text: string, max: number): string {
  const head = cutAtTokenBoundary(text, max * REDACT_WINDOW)
  const clean = redactSecrets(head)
  const kept = clean.slice(0, max)
  const dropped = text.length - head.length + clean.length - kept.length
  return dropped > 0 ? `${kept}… [truncated ${dropped} chars]` : kept
}

function formatArg(arg: unknown): string {
  if (typeof arg === 'string') return arg
  if (arg instanceof Error) return arg.stack ?? `${arg.name}: ${arg.message}`
  if (arg === null || typeof arg !== 'object') return String(arg)
  try {
    return JSON.stringify(arg)
  } catch {
    return String(arg)
  }
}

/** Renders console arguments roughly the way the browser console prints them. */
export function formatConsoleArgs(args: readonly unknown[]): string {
  return args.map(formatArg).join(' ')
}
