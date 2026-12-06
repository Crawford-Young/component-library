import { GITHUB_API, githubError, githubFetch, githubHeaders, readJsonObject } from './github'
import { createAppJwt } from './jwt'

// Refresh this long before GitHub's expiry so a token never lapses mid-request.
const REFRESH_MARGIN_MS = 60_000
const STEP = 'installation token request'

export interface InstallationTokenOptions {
  readonly appId: string
  /** PEM text (see `normalizePrivateKey`). */
  readonly privateKey: string
  readonly installationId: string
  readonly fetch?: typeof fetch
  readonly now?: () => number
}

interface CachedToken {
  readonly token: string
  readonly expiresAtMs: number
}

/**
 * Returns a getter for a GitHub App installation token. The token is cached until 60s before
 * `expires_at`, concurrent callers share one in-flight exchange, and failures are never cached.
 */
export function createInstallationTokenSource(
  options: InstallationTokenOptions,
): () => Promise<string> {
  const fetchImpl = options.fetch ?? fetch
  const now = options.now ?? Date.now
  let cached: CachedToken | undefined
  let inFlight: Promise<string> | undefined

  async function exchange(): Promise<string> {
    const jwt = createAppJwt(options.appId, options.privateKey, now())
    const response = await githubFetch(
      fetchImpl,
      STEP,
      `${GITHUB_API}/app/installations/${encodeURIComponent(options.installationId)}/access_tokens`,
      { method: 'POST', headers: githubHeaders(`Bearer ${jwt}`) },
    )
    if (!response.ok) throw githubError(STEP, response.status)
    const body = await readJsonObject(response, STEP)
    const expiresAtMs = typeof body.expires_at === 'string' ? Date.parse(body.expires_at) : NaN
    if (typeof body.token !== 'string' || Number.isNaN(expiresAtMs)) {
      throw githubError(STEP, response.status)
    }
    cached = { token: body.token, expiresAtMs }
    return body.token
  }

  return () => {
    if (cached && now() < cached.expiresAtMs - REFRESH_MARGIN_MS) {
      return Promise.resolve(cached.token)
    }
    inFlight ??= exchange().finally(() => {
      inFlight = undefined
    })
    return inFlight
  }
}
