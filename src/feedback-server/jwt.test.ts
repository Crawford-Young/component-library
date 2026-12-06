// @vitest-environment node
import { generateKeyPairSync, verify } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createAppJwt } from './jwt'

// Generated per run: a committed private key would trip secret scanners.
const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})

// 2026-12-06T12:00:00Z
const NOW_MS = Date.UTC(2026, 11, 6, 12, 0, 0)
const NOW_S = NOW_MS / 1000

function decodePart(part: string): unknown {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))
}

describe('createAppJwt', () => {
  it('signs an RS256 JWT that verifies against the public key', () => {
    const jwt = createAppJwt('12345', privateKey, NOW_MS)
    const [header, payload, signature] = jwt.split('.')
    expect(decodePart(header)).toEqual({ alg: 'RS256', typ: 'JWT' })
    const valid = verify(
      'sha256',
      Buffer.from(`${header}.${payload}`),
      publicKey,
      Buffer.from(signature, 'base64url'),
    )
    expect(valid).toBe(true)
  })

  it('backdates iat 60s for clock drift and expires 9 minutes out (GitHub caps at 10)', () => {
    const payload = decodePart(createAppJwt('12345', privateKey, NOW_MS).split('.')[1])
    expect(payload).toEqual({ iat: NOW_S - 60, exp: NOW_S + 540, iss: 12345 })
  })

  it('floors a sub-second clock', () => {
    const payload = decodePart(createAppJwt('1', privateKey, NOW_MS + 999).split('.')[1]) as {
      iat: number
    }
    expect(payload.iat).toBe(NOW_S - 60)
  })

  it('keeps a non-numeric issuer (a client ID) as a string', () => {
    const payload = decodePart(createAppJwt('Iv1.abc123', privateKey, NOW_MS).split('.')[1])
    expect(payload).toMatchObject({ iss: 'Iv1.abc123' })
  })

  it('uses unpadded base64url segments', () => {
    expect(createAppJwt('12345', privateKey, NOW_MS)).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/)
  })
})
