// @vitest-environment node
import { generateKeyPairSync } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'
import type { FeedbackReport } from '../components/ui/feedback-widget/types'
import { FeedbackError } from './errors'
import {
  createFeedbackHandler,
  type FeedbackAdapter,
  type FeedbackHandlerConfig,
  type FeedbackHandlerOptions,
} from './handler'

// Generated per run: a committed private key would trip secret scanners.
const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})

const NOW_MS = Date.UTC(2026, 11, 6, 12, 0, 0)
const API = 'https://api.github.com'
const PNG_BASE64 = 'iVBORw0KGgo='
const ISSUE_URL = 'https://github.com/acme/feedback/issues/7'

interface Ctx {
  readonly email: string
}
const ADMIN: Ctx = { email: 'owner@example.com' }

interface Call {
  readonly route: string
  readonly auth: string | null
  readonly body: Record<string, unknown> | undefined
}

type Route = () => Response

const json = (body: unknown, status = 200): Response => Response.json(body, { status })

function defaultRoutes(): Record<string, Route> {
  return {
    'POST /app/installations/777/access_tokens': () =>
      json({ token: 'ghs_test', expires_at: new Date(NOW_MS + 3_600_000).toISOString() }, 201),
    'GET /repos/acme/feedback/branches/feedback-assets': () => json({ name: 'feedback-assets' }),
    'GET /repos/acme/feedback': () => json({ default_branch: 'main' }),
    'GET /repos/acme/feedback/git/ref/heads/main': () => json({ object: { sha: 'abc123' } }),
    'POST /repos/acme/feedback/git/refs': () => json({ ref: 'refs/heads/feedback-assets' }, 201),
    'PUT_PREFIX /repos/acme/feedback/contents/feedback/': () => json({ content: {} }, 201),
    'POST /repos/acme/feedback/issues': () => json({ html_url: ISSUE_URL, number: 7 }, 201),
  }
}

function fakeGitHub(overrides: Record<string, Route> = {}) {
  const routes = { ...defaultRoutes(), ...overrides }
  const calls: Call[] = []
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input)
    const path = url.slice(API.length)
    const method = init?.method ?? 'GET'
    const route =
      method === 'PUT' && path.startsWith('/repos/acme/feedback/contents/feedback/')
        ? 'PUT_PREFIX /repos/acme/feedback/contents/feedback/'
        : `${method} ${path}`
    calls.push({
      route: `${method} ${path}`,
      auth: new Headers(init?.headers).get('authorization'),
      body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined,
    })
    const handler = routes[route]
    if (!handler) return json({ message: 'Not Found' }, 404)
    return handler()
  })
  return { fetchMock, calls, routes: () => calls.map((call) => call.route) }
}

function report(overrides: Partial<FeedbackReport> = {}): FeedbackReport {
  return {
    title: 'Save fails',
    description: 'Clicked save, nothing happened.',
    context: {
      route: '/settings',
      viewport: { width: 1280, height: 800, devicePixelRatio: 1 },
      userAgent: 'Mozilla/5.0',
      buildSha: 'abc1234',
      network: [],
      console: [],
    },
    ...overrides,
  }
}

function plainConfig(
  fetchMock: typeof fetch,
  overrides: Partial<FeedbackHandlerConfig> = {},
): FeedbackHandlerConfig {
  return {
    appId: '42',
    privateKey,
    installationId: '777',
    repo: 'acme/feedback',
    fetch: fetchMock,
    now: () => NOW_MS,
    ...overrides,
  }
}

function config(
  fetchMock: typeof fetch,
  overrides: Partial<FeedbackHandlerConfig> & { adapter?: FeedbackAdapter<Ctx> } = {},
): FeedbackHandlerOptions<Ctx> {
  const { adapter, ...rest } = overrides
  return {
    adapter: adapter ?? { isAdmin: (ctx) => ctx.email === ADMIN.email },
    config: () => plainConfig(fetchMock, rest),
  }
}

function issueCall(calls: readonly Call[]): Call {
  const call = calls.find((c) => c.route === 'POST /repos/acme/feedback/issues')
  if (!call) throw new Error('no issue was filed')
  return call
}

describe('createFeedbackHandler', () => {
  it('files an issue with the default labels and returns its URL and number', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).resolves.toEqual({ issueUrl: ISSUE_URL, issueNumber: 7 })
    expect(github.routes()).toEqual([
      'POST /app/installations/777/access_tokens',
      'POST /repos/acme/feedback/issues',
    ])
    const issue = issueCall(github.calls)
    expect(issue.auth).toBe('Bearer ghs_test')
    expect(issue.body).toMatchObject({
      title: 'Save fails',
      labels: ['feedback', 'for:claude-web'],
    })
    expect(issue.body?.body).toContain('Clicked save, nothing happened\\.')
  })

  it('commits the screenshot to the existing assets branch and embeds it inline', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(config(github.fetchMock))
    await handle(report({ screenshot: `data:image/png;base64,${PNG_BASE64}` }), ADMIN)
    expect(github.routes()).toEqual([
      'POST /app/installations/777/access_tokens',
      'GET /repos/acme/feedback/branches/feedback-assets',
      expect.stringMatching(
        /^PUT \/repos\/acme\/feedback\/contents\/feedback\/2026-12-06T12-00-00-000Z-[0-9a-f]{8}\.png$/,
      ),
      'POST /repos/acme/feedback/issues',
    ])
    const put = github.calls[2]
    expect(put.body).toMatchObject({ content: PNG_BASE64, branch: 'feedback-assets' })
    const path = put.route.replace('PUT /repos/acme/feedback/contents/', '')
    expect(issueCall(github.calls).body?.body).toContain(
      `![Screenshot](https://github.com/acme/feedback/blob/feedback-assets/${path}?raw=true)`,
    )
  })

  it('creates a missing assets branch from the default branch head', async () => {
    const github = fakeGitHub({
      'GET /repos/acme/feedback/branches/feedback-assets': () => json({}, 404),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await handle(report({ screenshot: `data:image/png;base64,${PNG_BASE64}` }), ADMIN)
    expect(github.routes().slice(1, 5)).toEqual([
      'GET /repos/acme/feedback/branches/feedback-assets',
      'GET /repos/acme/feedback',
      'GET /repos/acme/feedback/git/ref/heads/main',
      'POST /repos/acme/feedback/git/refs',
    ])
    expect(github.calls[4].body).toEqual({ ref: 'refs/heads/feedback-assets', sha: 'abc123' })
    expect(issueCall(github.calls).body?.body).toContain('![Screenshot](')
  })

  it('treats a 422 on branch creation as created concurrently and carries on', async () => {
    const github = fakeGitHub({
      'GET /repos/acme/feedback/branches/feedback-assets': () => json({}, 404),
      'POST /repos/acme/feedback/git/refs': () => json({ message: 'exists' }, 422),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await handle(report({ screenshot: `data:image/png;base64,${PNG_BASE64}` }), ADMIN)
    expect(github.routes()).toContainEqual(expect.stringMatching(/^PUT /))
    expect(issueCall(github.calls).body?.body).toContain('![Screenshot](')
  })

  const missingBranch = {
    'GET /repos/acme/feedback/branches/feedback-assets': () => json({}, 404),
  }
  it.each<[string, Record<string, Route>]>([
    [
      'the branch lookup fails',
      { 'GET /repos/acme/feedback/branches/feedback-assets': () => json({}, 500) },
    ],
    [
      'the repo lookup fails',
      { ...missingBranch, 'GET /repos/acme/feedback': () => json({}, 403) },
    ],
    [
      'the repo has no default branch',
      { ...missingBranch, 'GET /repos/acme/feedback': () => json({}) },
    ],
    [
      'the default ref lookup fails',
      { ...missingBranch, 'GET /repos/acme/feedback/git/ref/heads/main': () => json({}, 409) },
    ],
    [
      'the default ref has no sha',
      {
        ...missingBranch,
        'GET /repos/acme/feedback/git/ref/heads/main': () => json({ object: 1 }),
      },
    ],
    [
      'branch creation is refused',
      { ...missingBranch, 'POST /repos/acme/feedback/git/refs': () => json({}, 403) },
    ],
    [
      'the upload is refused',
      { 'PUT_PREFIX /repos/acme/feedback/contents/feedback/': () => json({}, 403) },
    ],
  ])('still files the issue, noting the missing screenshot, when %s', async (_label, overrides) => {
    const github = fakeGitHub(overrides)
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(
      handle(report({ screenshot: `data:image/png;base64,${PNG_BASE64}` }), ADMIN),
    ).resolves.toEqual({ issueUrl: ISSUE_URL, issueNumber: 7 })
    const body = String(issueCall(github.calls).body?.body)
    expect(body).toMatch(/_Screenshot upload failed: GitHub .+ failed \\\(\d+\\\)\\\._/)
    expect(body).not.toContain('![Screenshot]')
  })

  it('uses custom labels and assets branch', async () => {
    const github = fakeGitHub({
      'GET /repos/acme/feedback/branches/assets/shots': () => json({ name: 'assets/shots' }),
    })
    const handle = createFeedbackHandler(
      config(github.fetchMock, { labels: ['bug'], assetsBranch: 'assets/shots' }),
    )
    await handle(report({ screenshot: `data:image/png;base64,${PNG_BASE64}` }), ADMIN)
    const issue = issueCall(github.calls)
    expect(issue.body?.labels).toEqual(['bug'])
    expect(issue.body?.body).toContain(
      'https://github.com/acme/feedback/blob/assets/shots/feedback/',
    )
  })

  it('encodes the default branch name per path segment in the ref lookup', async () => {
    const github = fakeGitHub({
      ...missingBranch,
      'GET /repos/acme/feedback': () => json({ default_branch: 'release/v1#2' }),
      'GET /repos/acme/feedback/git/ref/heads/release/v1%232': () =>
        json({ object: { sha: 'def456' } }),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await handle(report({ screenshot: `data:image/png;base64,${PNG_BASE64}` }), ADMIN)
    expect(github.routes()).toContain('GET /repos/acme/feedback/git/ref/heads/release/v1%232')
    expect(
      github.calls.find((c) => c.route === 'POST /repos/acme/feedback/git/refs')?.body,
    ).toEqual({ ref: 'refs/heads/feedback-assets', sha: 'def456' })
  })

  it('answers a non-admin with 404 before rate limiting, parsing or calling GitHub', async () => {
    const github = fakeGitHub()
    const rateLimit = vi.fn(() => true)
    const parse = vi.fn(() => report())
    const handle = createFeedbackHandler(
      config(github.fetchMock, { adapter: { isAdmin: async () => false, rateLimit, parse } }),
    )
    await expect(handle(report(), { email: 'x@example.com' })).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
    })
    expect(rateLimit).not.toHaveBeenCalled()
    expect(parse).not.toHaveBeenCalled()
    expect(github.fetchMock).not.toHaveBeenCalled()
  })

  it('answers 429 when the rate limit refuses, before parsing', async () => {
    const github = fakeGitHub()
    const parse = vi.fn(() => report())
    const handle = createFeedbackHandler(
      config(github.fetchMock, {
        adapter: { isAdmin: () => true, rateLimit: async () => false, parse },
      }),
    )
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({
      status: 429,
      code: 'rate_limited',
    })
    expect(parse).not.toHaveBeenCalled()
    expect(github.fetchMock).not.toHaveBeenCalled()
  })

  it('passes an allowed request through the adapter parse and the built-in checks', async () => {
    const github = fakeGitHub()
    const parse = vi.fn(async (raw: unknown) => ({ ...(raw as FeedbackReport), title: 'Parsed' }))
    const handle = createFeedbackHandler(
      config(github.fetchMock, { adapter: { isAdmin: () => true, rateLimit: () => true, parse } }),
    )
    await handle(report(), ADMIN)
    expect(parse).toHaveBeenCalledWith(report())
    expect(issueCall(github.calls).body?.title).toBe('Parsed')
  })

  it('answers 400 with a generic message when the adapter parse throws (e.g. a ZodError)', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(
      config(github.fetchMock, {
        adapter: {
          isAdmin: () => true,
          parse: () => {
            throw new Error('Zod: secret internals')
          },
        },
      }),
    )
    const error = await handle({}, ADMIN).catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 400, code: 'invalid_request' })
    expect((error as Error).message).toBe('Invalid feedback report')
  })

  it('keeps a FeedbackError thrown by the adapter parse as-is', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(
      config(github.fetchMock, {
        adapter: {
          isAdmin: () => true,
          parse: () => {
            throw new FeedbackError(400, 'invalid_request', 'title: too short')
          },
        },
      }),
    )
    await expect(handle({}, ADMIN)).rejects.toThrow('title: too short')
  })

  it('still applies the built-in checks to what the adapter parse returns', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(
      config(github.fetchMock, {
        adapter: {
          isAdmin: () => true,
          parse: () => ({ ...report(), screenshot: 'javascript:x' }),
        },
      }),
    )
    await expect(handle({}, ADMIN)).rejects.toMatchObject({ status: 400 })
    expect(github.fetchMock).not.toHaveBeenCalled()
  })

  it('validates with the built-in parser when the adapter has none', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle({ title: '' }, ADMIN)).rejects.toMatchObject({ status: 400 })
  })

  it.each<[string, Route]>([
    ['refused', () => json({ message: 'Resource not accessible' }, 403)],
    ['answered without html_url', () => json({ number: 7 }, 201)],
    ['answered without a number', () => json({ html_url: ISSUE_URL }, 201)],
  ])('answers 502 when issue creation is %s', async (_label, route) => {
    const github = fakeGitHub({ 'POST /repos/acme/feedback/issues': route })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({
      status: 502,
      code: 'github_error',
    })
  })

  it('reuses the installation token across requests', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(config(github.fetchMock))
    await handle(report(), ADMIN)
    await handle(report(), ADMIN)
    expect(github.routes().filter((route) => route.includes('access_tokens'))).toHaveLength(1)
  })

  it('resolves a config thunk lazily, once, and retries it after a failure', async () => {
    const github = fakeGitHub()
    const thunk = vi
      .fn<() => Promise<FeedbackHandlerConfig>>()
      .mockRejectedValueOnce(new FeedbackError(500, 'config_error', 'Missing feedback env: X'))
      .mockResolvedValue(plainConfig(github.fetchMock))
    const handle = createFeedbackHandler<Ctx>({
      adapter: { isAdmin: () => true },
      config: thunk,
    })
    expect(thunk).not.toHaveBeenCalled()
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({ code: 'config_error' })
    await handle(report(), ADMIN)
    await handle(report(), ADMIN)
    expect(thunk).toHaveBeenCalledTimes(2)
  })

  it('accepts a synchronous thunk', async () => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler<Ctx>({
      adapter: { isAdmin: () => true },
      config: () => plainConfig(github.fetchMock),
    })
    await expect(handle(report(), ADMIN)).resolves.toMatchObject({ issueNumber: 7 })
  })

  const throwingConfig = (): FeedbackHandlerConfig => {
    throw new FeedbackError(500, 'config_error', 'Missing feedback env: FEEDBACK_REPO')
  }

  it('answers a non-admin with 404 without resolving the config, even if it would throw', async () => {
    const config = vi.fn(throwingConfig)
    const handle = createFeedbackHandler<Ctx>({
      adapter: { isAdmin: (ctx) => ctx.email === ADMIN.email },
      config,
    })
    await expect(handle(report(), { email: 'x@example.com' })).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
    })
    expect(config).not.toHaveBeenCalled()
  })

  it('answers an admin with 500 when the config cannot be resolved', async () => {
    const handle = createFeedbackHandler<Ctx>({
      adapter: { isAdmin: () => true },
      config: throwingConfig,
    })
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({
      status: 500,
      code: 'config_error',
    })
  })

  it('resolves the config after rate limiting and parsing', async () => {
    const config = vi.fn(throwingConfig)
    const rateLimited = createFeedbackHandler<Ctx>({
      adapter: { isAdmin: () => true, rateLimit: () => false },
      config,
    })
    await expect(rateLimited(report(), ADMIN)).rejects.toMatchObject({ status: 429 })
    const invalid = createFeedbackHandler<Ctx>({ adapter: { isAdmin: () => true }, config })
    await expect(invalid({ title: '' }, ADMIN)).rejects.toMatchObject({ status: 400 })
    expect(config).not.toHaveBeenCalled()
  })

  it('retries issue creation without labels when GitHub answers 422', async () => {
    let attempts = 0
    const github = fakeGitHub({
      'POST /repos/acme/feedback/issues': () =>
        ++attempts === 1
          ? json(
              {
                message: 'Validation Failed',
                errors: [{ resource: 'Issue', field: 'labels', code: 'invalid' }],
              },
              422,
            )
          : json({ html_url: ISSUE_URL, number: 7 }, 201),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).resolves.toEqual({ issueUrl: ISSUE_URL, issueNumber: 7 })
    const issues = github.calls.filter((c) => c.route === 'POST /repos/acme/feedback/issues')
    expect(issues).toHaveLength(2)
    expect(issues[0].body?.labels).toEqual(['feedback', 'for:claude-web'])
    expect(issues[1].body).not.toHaveProperty('labels')
    expect(issues[1].body?.title).toBe('Save fails')
  })

  it('answers 502 without retrying when a 422 does not mention labels', async () => {
    const github = fakeGitHub({
      'POST /repos/acme/feedback/issues': () =>
        json({ message: 'Validation Failed', errors: [{ field: 'title', code: 'invalid' }] }, 422),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({ status: 502 })
    expect(github.calls.filter((c) => c.route.endsWith('/issues'))).toHaveLength(1)
  })

  it('retries without labels when a 422 names the Label resource', async () => {
    let attempts = 0
    const github = fakeGitHub({
      'POST /repos/acme/feedback/issues': () =>
        ++attempts === 1
          ? json({ errors: [{ resource: 'Label', code: 'invalid' }] }, 422)
          : json({ html_url: ISSUE_URL, number: 7 }, 201),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).resolves.toMatchObject({ issueNumber: 7 })
    expect(github.calls.filter((c) => c.route.endsWith('/issues'))).toHaveLength(2)
  })

  it.each<[string, unknown]>([
    [
      'only a message mentions labels',
      { message: 'Validation Failed', errors: [{ field: 'title', message: 'no label here' }] },
    ],
    ['the body has no errors list', { message: 'label problem' }],
    ['the body is JSON null', null],
    ['an error entry is not an object', { errors: ['labels', null] }],
  ])('answers 502 without retrying when a 422 is not a label error: %s', async (_label, body) => {
    const github = fakeGitHub({
      'POST /repos/acme/feedback/issues': () => json(body, 422),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({ status: 502 })
    expect(github.calls.filter((c) => c.route.endsWith('/issues'))).toHaveLength(1)
  })

  it('answers 502 without retrying when a 422 body is not JSON', async () => {
    const github = fakeGitHub({
      'POST /repos/acme/feedback/issues': () => new Response('nope', { status: 422 }),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({ status: 502 })
    expect(github.calls.filter((c) => c.route.endsWith('/issues'))).toHaveLength(1)
  })

  it('answers 502 without retrying when a 422 body cannot be read', async () => {
    const unreadable = (): Response =>
      Object.assign(new Response(null, { status: 422 }), {
        text: () => Promise.reject(new Error('stream broke')),
      })
    const github = fakeGitHub({ 'POST /repos/acme/feedback/issues': unreadable })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({ status: 502 })
    expect(github.calls.filter((c) => c.route.endsWith('/issues'))).toHaveLength(1)
  })

  it('answers 502 when the unlabelled retry also fails', async () => {
    const github = fakeGitHub({
      'POST /repos/acme/feedback/issues': () =>
        json(
          {
            message: 'Validation Failed',
            errors: [{ resource: 'Issue', field: 'labels', code: 'invalid' }],
          },
          422,
        ),
    })
    const handle = createFeedbackHandler(config(github.fetchMock))
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({ status: 502 })
    expect(github.calls.filter((c) => c.route.endsWith('/issues'))).toHaveLength(2)
  })

  it.each<[string, Partial<FeedbackHandlerConfig>]>([
    ['a repo without an owner', { repo: 'feedback' }],
    ['a repo with a path segment', { repo: 'acme/feedback/../x' }],
    ['an assets branch with unsafe characters', { assetsBranch: 'a b?' }],
    ['an assets branch with a . segment', { assetsBranch: 'a/./b' }],
    ['an assets branch with a .. segment', { assetsBranch: 'a/../b' }],
    ['an assets branch of just .', { assetsBranch: '.' }],
    ['an assets branch with a trailing slash', { assetsBranch: 'assets/' }],
    ['an assets branch with a leading slash', { assetsBranch: '/assets' }],
    ['an assets branch with an empty segment', { assetsBranch: 'a//b' }],
    ['an assets branch ending in .lock', { assetsBranch: 'shots.lock' }],
    ['an assets branch with a .lock segment', { assetsBranch: 'a.lock/b' }],
    ['an assets branch starting with a dot', { assetsBranch: '.assets' }],
    ['an assets branch with a dot-led segment', { assetsBranch: 'a/.b' }],
    ['an assets branch ending with a dot', { assetsBranch: 'assets.' }],
    ['an assets branch with a segment ending in a dot', { assetsBranch: 'a./b' }],
    ['a malformed private key', { privateKey: 'nope' }],
  ])('rejects %s as a config error', async (_label, overrides) => {
    const github = fakeGitHub()
    const handle = createFeedbackHandler(config(github.fetchMock, overrides))
    await expect(handle(report(), ADMIN)).rejects.toMatchObject({
      status: 500,
      code: 'config_error',
    })
  })

  it('defaults to the global fetch and clock', async () => {
    const github = fakeGitHub()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(github.fetchMock)
    try {
      const handle = createFeedbackHandler<Ctx>({
        adapter: { isAdmin: () => true },
        config: { appId: '42', privateKey, installationId: '777', repo: 'acme/feedback' },
      })
      await expect(handle(report(), ADMIN)).resolves.toMatchObject({ issueNumber: 7 })
      expect(fetchSpy).toHaveBeenCalled()
    } finally {
      fetchSpy.mockRestore()
    }
  })
})
