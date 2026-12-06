import { FeedbackError } from './errors'

export const GITHUB_API = 'https://api.github.com'
const HTTP_BAD_GATEWAY = 502

/** Headers every GitHub REST call sends; `auth` is the full Authorization value. */
export function githubHeaders(auth: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: auth,
    'Content-Type': 'application/json',
    'User-Agent': 'crawfordyoung-ui-feedback',
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

export function githubError(what: string, status?: number): FeedbackError {
  const suffix = status === undefined ? 'network error' : String(status)
  return new FeedbackError(HTTP_BAD_GATEWAY, 'github_error', `GitHub ${what} failed (${suffix})`)
}

/** `fetch` with network failures surfaced as a 502 naming the step. */
export async function githubFetch(
  fetchImpl: typeof fetch,
  what: string,
  url: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetchImpl(url, init)
  } catch {
    throw githubError(what)
  }
}

/** Parses a JSON object body, or throws a 502 naming the step. */
export async function readJsonObject(
  response: Response,
  what: string,
): Promise<Record<string, unknown>> {
  const body: unknown = await response.json().catch(() => null)
  if (typeof body !== 'object' || body === null) throw githubError(what, response.status)
  return body as Record<string, unknown>
}
