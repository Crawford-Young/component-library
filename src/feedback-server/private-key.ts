import { FeedbackError } from './errors'

const PEM_PREFIX = '-----BEGIN'
const HTTP_INTERNAL_ERROR = 500

function stripQuotes(value: string): string {
  const trimmed = value.trim()
  const first = trimmed[0]
  if (trimmed.length >= 2 && (first === '"' || first === "'") && trimmed.endsWith(first)) {
    return trimmed.slice(1, -1).trim()
  }
  return trimmed
}

function toPem(value: string): string {
  return value.replace(/\\n/g, '\n').replace(/\r\n/g, '\n').trim()
}

/**
 * Accepts the GitHub App private key in any form an env var tends to hold it: a raw PEM, a PEM
 * on one line with literal `\n` sequences, or base64 of the PEM, optionally wrapped in quotes.
 * Returns the PEM text. Throws a 500 `config_error` that never echoes the value.
 */
export function normalizePrivateKey(raw: string): string {
  const value = stripQuotes(raw)
  if (value.startsWith(PEM_PREFIX)) return toPem(value)
  const decoded = toPem(Buffer.from(value, 'base64').toString('utf8'))
  if (decoded.startsWith(PEM_PREFIX)) return decoded
  throw new FeedbackError(
    HTTP_INTERNAL_ERROR,
    'config_error',
    'FEEDBACK_GITHUB_APP_PRIVATE_KEY is neither a PEM private key nor base64 of one',
  )
}
