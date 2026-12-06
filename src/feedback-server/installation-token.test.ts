// @vitest-environment node
import { generateKeyPairSync, verify } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import { FeedbackError } from './errors'
import { createInstallationTokenSource } from './installation-token'

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})

const START_MS = Date.UTC(2026, 11, 6, 12, 0, 0)
const HOUR_MS = 60 * 60 * 1000

function tokenResponse(token: string, expiresAtMs: number): Response {
  return Response.json({ token, expires_at: new Date(expiresAtMs).toISOString() }, { status: 201 })
}

function setup(responses: (() => Response | Promise<Response>)[]) {
  let now = START_MS
  const fetchMock = vi.fn<typeof fetch>(async () => {
    const next = responses.shift()
    if (!next) throw new Error('unexpected fetch')
    return next()
  })
  const getToken = createInstallationTokenSource({
    appId: '42',
    privateKey,
    installationId: '777',
    fetch: fetchMock,
    now: () => now,
  })
  return {
    getToken,
    fetchMock,
    advance: (ms: number) => {
      now += ms
    },
  }
}

describe('createInstallationTokenSource', () => {
  it('exchanges a signed app JWT for an installation token', async () => {
    const { getToken, fetchMock } = setup([() => tokenResponse('ghs_one', START_MS + HOUR_MS)])
    await expect(getToken()).resolves.toBe('ghs_one')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.github.com/app/installations/777/access_tokens')
    expect(init?.method).toBe('POST')
    const headers = new Headers(init?.headers)
    expect(headers.get('accept')).toBe('application/vnd.github+json')
    expect(headers.get('x-github-api-version')).toBe('2022-11-28')
    const jwt = headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
    const [header, payload, signature] = jwt.split('.')
    expect(
      verify(
        'sha256',
        Buffer.from(`${header}.${payload}`),
        publicKey,
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true)
    expect(JSON.parse(Buffer.from(payload, 'base64url').toString())).toMatchObject({ iss: 42 })
  })

  it('reuses the cached token until 60s before it expires, then refreshes', async () => {
    const { getToken, fetchMock, advance } = setup([
      () => tokenResponse('ghs_one', START_MS + HOUR_MS),
      () => tokenResponse('ghs_two', START_MS + 2 * HOUR_MS),
    ])
    await expect(getToken()).resolves.toBe('ghs_one')
    advance(HOUR_MS - 61_000)
    await expect(getToken()).resolves.toBe('ghs_one')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    advance(1_000)
    await expect(getToken()).resolves.toBe('ghs_two')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shares one in-flight request between concurrent callers', async () => {
    let release: (response: Response) => void = () => undefined
    const { getToken, fetchMock } = setup([
      () =>
        new Promise<Response>((resolve) => {
          release = resolve
        }),
    ])
    const first = getToken()
    const second = getToken()
    await Promise.resolve()
    release(tokenResponse('ghs_shared', START_MS + HOUR_MS))
    await expect(Promise.all([first, second])).resolves.toEqual(['ghs_shared', 'ghs_shared'])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('never caches a failed exchange: the next call retries', async () => {
    const { getToken, fetchMock } = setup([
      () => new Response('{"message":"Bad credentials"}', { status: 401 }),
      () => tokenResponse('ghs_retry', START_MS + HOUR_MS),
    ])
    const failure = await getToken().catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(FeedbackError)
    expect(failure).toMatchObject({ status: 502, code: 'github_error' })
    expect((failure as Error).message).toContain('401')
    await expect(getToken()).resolves.toBe('ghs_retry')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('wraps a network failure as a 502', async () => {
    const { getToken } = setup([
      () => {
        throw new TypeError('fetch failed')
      },
    ])
    await expect(getToken()).rejects.toMatchObject({ status: 502, code: 'github_error' })
  })

  it.each([
    ['no token', { expires_at: '2026-12-06T13:00:00Z' }],
    ['no expiry', { token: 'ghs_x' }],
    ['a bad expiry', { token: 'ghs_x', expires_at: 'soon' }],
    ['not an object', null],
  ])('rejects a response with %s as a 502', async (_label, body) => {
    const { getToken } = setup([() => Response.json(body, { status: 201 })])
    await expect(getToken()).rejects.toMatchObject({ status: 502, code: 'github_error' })
  })

  it('rejects an invalid JSON body as a 502', async () => {
    const { getToken } = setup([() => new Response('not json', { status: 201 })])
    await expect(getToken()).rejects.toMatchObject({ status: 502, code: 'github_error' })
  })

  it('defaults to the global fetch and clock', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(tokenResponse('ghs_global', Date.now() + HOUR_MS))
    try {
      const getToken = createInstallationTokenSource({
        appId: '42',
        privateKey,
        installationId: '777',
      })
      await expect(getToken()).resolves.toBe('ghs_global')
      expect(fetchSpy).toHaveBeenCalledTimes(1)
    } finally {
      fetchSpy.mockRestore()
    }
  })
})
