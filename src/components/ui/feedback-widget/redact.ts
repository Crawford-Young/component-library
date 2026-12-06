// Pure redaction helpers for feedback capture. Everything the capture module records passes
// through here before it is stored, so a report never carries credentials even if the owner
// forgets to look at it before sending.

export const REDACTED = '[redacted]'

const UNPARSEABLE_URL = '[unparseable url]'
// Fallback origin for resolving relative URLs; only the path and query are ever kept.
const DEFAULT_BASE = 'http://localhost'

// Credential words matched anywhere in a name. `code` is separate: JSON error bodies carry
// `"code": "E_X"`, so only the query-string patterns include it.
const NAME_WORDS = 'token|key|secret|password|passwd|credential|signature|session|auth'
// Short words that would over-match as substrings (`design`, `passenger`), so they only count
// as a whole name or a `-`/`_` delimited part of one (`sig`, `X-Amz-Sig`, `access_pass`).
const SHORT_WORDS = 'sig|sid|pass|pwd|jwt'
const SHORT_NAME = `(?:[\\w-]*[_-])?(?:${SHORT_WORDS})`

// Matching is case-insensitive.
const SENSITIVE_PARAM = new RegExp(
  `(?:${NAME_WORDS}|code)|^(?:[\\w-]*[_-])?(?:${SHORT_WORDS})(?:[_-][\\w-]*)?$`,
  'i',
)

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  // Credential header lines: everything after the separator to the end of the line.
  [
    /\b(proxy-authorization|authorization|set-cookie|cookie|x-api-key)\s*[:=][^\n]*/gi,
    `$1: ${REDACTED}`,
  ],
  [/(\bBearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, `$1${REDACTED}`],
  [/\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})/g, REDACTED],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, REDACTED],
  // JSON string fields named like a credential. `code` is left out on purpose: error bodies
  // routinely carry `"code": "E_SOMETHING"`, which is exactly what a bug report needs.
  [
    new RegExp(
      `("(?:[\\w-]*(?:${NAME_WORDS}|cookie)[\\w-]*|${SHORT_NAME}(?:[_-][\\w-]*)?)"\\s*:\\s*)` +
        '(?:"(?:[^"\\\\]|\\\\.)*"|\\[[^\\]]*\\])',
      'gi',
    ),
    `$1"${REDACTED}"`,
  ],
  // Query-string style pairs inside free text (URLs in console messages).
  [
    new RegExp(
      `\\b([\\w-]*(?:${NAME_WORDS}|code)[\\w-]*|${SHORT_NAME}(?:[_-][\\w-]*)?)=[^&\\s"'#]+`,
      'gi',
    ),
    `$1=${REDACTED}`,
  ],
  [/\b[0-9a-f]{32,}\b/gi, REDACTED],
]

// Long runs of base64/base64url characters that mix digits and both letter cases: random-looking
// enough to be a key, unlike a long word or a kebab-case path segment.
const BASE64_RUN = /[A-Za-z0-9+_-]{32,}={0,2}/g
const looksRandom = (run: string): boolean =>
  /[0-9]/.test(run) && /[a-z]/.test(run) && /[A-Z]/.test(run)

export function isSensitiveParamName(name: string): boolean {
  return SENSITIVE_PARAM.test(name)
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
