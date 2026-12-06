// Pure redaction helpers for feedback capture. Everything the capture module records passes
// through here before it is stored, so a report never carries credentials even if the owner
// forgets to look at it before sending.

export const REDACTED = '[redacted]'

const UNPARSEABLE_URL = '[unparseable url]'
// Fallback origin for resolving relative URLs; only the path and query are ever kept.
const DEFAULT_BASE = 'http://localhost'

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

// A JSON value: string, array of strings/scalars, one-level object, or a bare scalar.
const JSON_STRING = '"(?:[^"\\\\]|\\\\.)*"'
const JSON_SCALAR = '[^\\s,"\\[\\]{}]+'
const JSON_VALUE = new RegExp(
  `${JSON_STRING}|\\[(?:\\s*(?:${JSON_STRING}|${JSON_SCALAR})\\s*,?)*\\s*\\]` +
    `|\\{(?:[^{}"]|${JSON_STRING})*\\}|${JSON_SCALAR}`,
  'y',
)
const JSON_KEY = /"((?:[^"\\]|\\.)*)"\s*:\s*/g

// Credential-ish words in prose and logged objects: `password: x`, `token = x`, `{'pwd': 'x'}`,
// `password is x`, `token x`. A value that is already `[redacted]` is left alone.
const CREDENTIAL_WORD =
  '[\\w-]*(?:password|passwd|passphrase|token|secret|api[_-]?key|sid|pwd|jwt|otp)s?'
const CREDENTIAL_PROSE = new RegExp(
  `(\\b${CREDENTIAL_WORD}['"]?[ \\t]*(?:[:=][ \\t]*|[ \\t](?:is[ \\t])?))(?!["']?\\[redacted\\])` +
    `("[^"]*"|'[^']*'|[^\\s,;&'"}\\])]+)`,
  'gi',
)
const QUERY_PAIR = /([\w.[\]%-]+)=[^&\s"'#;]+/g

/** JSON fields named like a credential lose their value, whatever type it is. */
function redactJsonFields(text: string): string {
  let out = ''
  let last = 0
  for (const key of text.matchAll(JSON_KEY)) {
    const start = key.index + key[0].length
    if (key.index < last || !isCredentialName(key[1])) continue
    JSON_VALUE.lastIndex = start
    const value = JSON_VALUE.exec(text)
    if (!value) continue
    out += `${text.slice(last, start)}"${REDACTED}"`
    last = start + value[0].length
  }
  return out + text.slice(last)
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  // Credential header lines: everything after the separator to the end of the line.
  [
    /\b(proxy-authorization|authorization|set-cookie|cookie|x-api-key)\s*[:=][^\n]*/gi,
    `$1: ${REDACTED}`,
  ],
  [/(\bBearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, `$1${REDACTED}`],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, REDACTED],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, REDACTED],
]

// Long runs of base64/base64url characters that mix digits and both letter cases: random-looking
// enough to be a key, unlike a long word or a kebab-case path segment.
const BASE64_RUN = /[A-Za-z0-9+_-]{32,}={0,2}/g
const looksRandom = (run: string): boolean =>
  /[0-9]/.test(run) && /[a-z]/.test(run) && /[A-Z]/.test(run)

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

/** Scrubs secret-looking substrings (tokens, keys, credential headers) out of free text. */
export function redactSecrets(text: string): string {
  let out = text
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement)
  // JSON fields keep `"code": "E_X"` (credential names only); query pairs also scrub `code=`.
  out = redactJsonFields(out)
    .replace(QUERY_PAIR, (pair, name: string) =>
      isSensitiveParamName(name) ? `${name}=${REDACTED}` : pair,
    )
    .replace(CREDENTIAL_PROSE, `$1${REDACTED}`)
    .replace(/\b[0-9a-f]{32,}\b/gi, REDACTED)
  return out.replace(BASE64_RUN, (run) => (looksRandom(run) ? REDACTED : run))
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text
  return `${text.slice(0, max)}… [truncated ${text.length - max} chars]`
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
