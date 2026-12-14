import { sign } from 'node:crypto'

// Not `lib/minutes`: this entry must share no runtime chunk with the components (check-server-entry).
const MS_PER_SECOND = 1000
// GitHub rejects an app JWT issued in the future or living past 10 minutes: backdate for clock
// drift and stay under the cap.
const ISSUED_AT_SKEW_S = 60
const LIFETIME_S = 9 * 60

function base64url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url')
}

/**
 * Signs the RS256 JWT a GitHub App uses to authenticate as itself. A numeric `appId` is sent as a
 * number; anything else (a client ID) as a string.
 */
export function createAppJwt(appId: string, privateKeyPem: string, nowMs: number): string {
  const now = Math.floor(nowMs / MS_PER_SECOND)
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const payload = base64url(
    JSON.stringify({
      iat: now - ISSUED_AT_SKEW_S,
      exp: now + LIFETIME_S,
      iss: /^\d+$/.test(appId) ? Number(appId) : appId,
    }),
  )
  const signingInput = `${header}.${payload}`
  const signature = sign('sha256', Buffer.from(signingInput), privateKeyPem)
  return `${signingInput}.${base64url(signature)}`
}
