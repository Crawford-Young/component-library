import { randomBytes } from 'node:crypto'
import type { FeedbackReport } from '../components/ui/feedback-widget/types'
import { FeedbackError } from './errors'
import { GITHUB_API, githubError, githubFetch, githubHeaders, readJsonObject } from './github'
import { createInstallationTokenSource } from './installation-token'
import { buildIssueBody } from './issue-body'
import { normalizePrivateKey } from './private-key'
import { parseFeedbackReport } from './validate'

const HTTP_BAD_REQUEST = 400
const HTTP_NOT_FOUND = 404
const HTTP_UNPROCESSABLE = 422
const HTTP_TOO_MANY_REQUESTS = 429
const HTTP_INTERNAL_ERROR = 500
const DEFAULT_LABELS: readonly string[] = ['feedback', 'for:claude-web']
const DEFAULT_ASSETS_BRANCH = 'feedback-assets'
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,'
const RANDOM_SUFFIX_BYTES = 4
// Both end up in API paths and blob URLs unencoded, so only plain characters are allowed.
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/
const BRANCH_PATTERN = /^(?!.*\.\.)[\w./-]+$/

/** The app-side policy: who may file, how often, and how the body is validated. */
export interface FeedbackAdapter<Ctx> {
  /** Resolve `false` to answer 404, so the route looks absent to everyone else. */
  isAdmin(ctx: Ctx): boolean | Promise<boolean>
  /** Resolve `false` to answer 429. Runs only for admins. */
  rateLimit?(ctx: Ctx): boolean | Promise<boolean>
  /**
   * Validates the raw body (e.g. a Zod schema's `parse`); defaults to `parseFeedbackReport`. A
   * non-`FeedbackError` throw becomes a generic 400. The built-in checks still run on its result.
   */
  parse?(raw: unknown): FeedbackReport | Promise<FeedbackReport>
}

export interface FeedbackHandlerConfig<Ctx> {
  readonly appId: string
  /** Raw PEM, PEM with literal `\n`, or base64 of the PEM (see `normalizePrivateKey`). */
  readonly privateKey: string
  readonly installationId: string
  /** `owner/name` of the repo issues are filed in. */
  readonly repo: string
  readonly adapter: FeedbackAdapter<Ctx>
  /** Defaults to `['feedback', 'for:claude-web']`. */
  readonly labels?: readonly string[]
  /** Branch screenshots are committed to; created from the default branch if missing. */
  readonly assetsBranch?: string
  readonly fetch?: typeof fetch
  readonly now?: () => number
}

/** A config, or a thunk resolved on the first request (so env reads don't run at build time). */
export type FeedbackHandlerConfigSource<Ctx> =
  | FeedbackHandlerConfig<Ctx>
  | (() => FeedbackHandlerConfig<Ctx> | Promise<FeedbackHandlerConfig<Ctx>>)

export interface FeedbackIssue {
  readonly issueUrl: string
  readonly issueNumber: number
}

export type FeedbackHandler<Ctx> = (raw: unknown, ctx: Ctx) => Promise<FeedbackIssue>

interface Setup<Ctx> {
  readonly config: FeedbackHandlerConfig<Ctx>
  readonly fetch: typeof fetch
  readonly now: () => number
  readonly branch: string
  readonly getToken: () => Promise<string>
}

type Api = (step: string, method: string, path: string, body?: unknown) => Promise<Response>

function configError(message: string): FeedbackError {
  return new FeedbackError(HTTP_INTERNAL_ERROR, 'config_error', message)
}

function stringAt(value: unknown, ...keys: string[]): string | undefined {
  let current = value
  for (const key of keys) {
    if (typeof current !== 'object' || current === null) return undefined
    current = (current as Record<string, unknown>)[key]
  }
  return typeof current === 'string' ? current : undefined
}

async function resolveSetup<Ctx>(source: FeedbackHandlerConfigSource<Ctx>): Promise<Setup<Ctx>> {
  const config = typeof source === 'function' ? await source() : source
  if (!REPO_PATTERN.test(config.repo)) throw configError('repo must be "owner/name"')
  const branch = config.assetsBranch ?? DEFAULT_ASSETS_BRANCH
  if (!BRANCH_PATTERN.test(branch)) throw configError('assetsBranch has unsupported characters')
  const fetchImpl = config.fetch ?? fetch
  const now = config.now ?? Date.now
  const getToken = createInstallationTokenSource({
    appId: config.appId,
    privateKey: normalizePrivateKey(config.privateKey),
    installationId: config.installationId,
    fetch: fetchImpl,
    now,
  })
  return { config, fetch: fetchImpl, now, branch, getToken }
}

async function parseReport<Ctx>(
  adapter: FeedbackAdapter<Ctx>,
  raw: unknown,
): Promise<FeedbackReport> {
  if (!adapter.parse) return parseFeedbackReport(raw)
  let parsed: FeedbackReport
  try {
    parsed = await adapter.parse(raw)
  } catch (error) {
    if (error instanceof FeedbackError) throw error
    throw new FeedbackError(HTTP_BAD_REQUEST, 'invalid_request', 'Invalid feedback report')
  }
  return parseFeedbackReport(parsed)
}

async function ensureBranch(api: Api, branch: string): Promise<void> {
  const lookup = await api('assets branch lookup', 'GET', `/branches/${branch}`)
  if (lookup.ok) return
  if (lookup.status !== HTTP_NOT_FOUND) throw githubError('assets branch lookup', lookup.status)

  const repo = await api('repository lookup', 'GET', '')
  const defaultBranch = repo.ok
    ? stringAt(await readJsonObject(repo, 'repository lookup'), 'default_branch')
    : undefined
  if (!defaultBranch) throw githubError('repository lookup', repo.status)

  const ref = await api('default branch lookup', 'GET', `/git/ref/heads/${defaultBranch}`)
  const sha = ref.ok
    ? stringAt(await readJsonObject(ref, 'default branch lookup'), 'object', 'sha')
    : undefined
  if (!sha) throw githubError('default branch lookup', ref.status)

  const create = await api('assets branch creation', 'POST', '/git/refs', {
    ref: `refs/heads/${branch}`,
    sha,
  })
  // 422: another request created it first.
  if (!create.ok && create.status !== HTTP_UNPROCESSABLE) {
    throw githubError('assets branch creation', create.status)
  }
}

/** Commits the PNG to the assets branch and returns its inline-image URL. */
async function uploadScreenshot<Ctx>(
  setup: Setup<Ctx>,
  api: Api,
  dataUrl: string,
): Promise<string> {
  await ensureBranch(api, setup.branch)
  const stamp = new Date(setup.now()).toISOString().replace(/[:.]/g, '-')
  const path = `feedback/${stamp}-${randomBytes(RANDOM_SUFFIX_BYTES).toString('hex')}.png`
  const upload = await api('screenshot upload', 'PUT', `/contents/${path}`, {
    message: 'feedback: screenshot',
    content: dataUrl.slice(PNG_DATA_URL_PREFIX.length),
    branch: setup.branch,
  })
  if (!upload.ok) throw githubError('screenshot upload', upload.status)
  return `https://github.com/${setup.config.repo}/blob/${setup.branch}/${path}?raw=true`
}

/**
 * Builds the server side of `FeedbackWidget`: `(raw, ctx) => { issueUrl, issueNumber }`. Order:
 * `adapter.isAdmin` (404) → `adapter.rateLimit` (429) → parse (400). A screenshot is committed to
 * the assets branch and embedded inline; if that fails the issue is still filed with a note.
 * Pair it with `feedbackErrorResponse` in the route's `catch`.
 */
export function createFeedbackHandler<Ctx>(
  source: FeedbackHandlerConfigSource<Ctx>,
): FeedbackHandler<Ctx> {
  let ready: Promise<Setup<Ctx>> | undefined

  return async (raw, ctx) => {
    ready ??= resolveSetup(source).catch((error: unknown) => {
      ready = undefined
      throw error
    })
    const setup = await ready
    const { adapter } = setup.config
    if (!(await adapter.isAdmin(ctx))) {
      throw new FeedbackError(HTTP_NOT_FOUND, 'not_found', 'Not found')
    }
    if (adapter.rateLimit && !(await adapter.rateLimit(ctx))) {
      throw new FeedbackError(HTTP_TOO_MANY_REQUESTS, 'rate_limited', 'Too many feedback reports')
    }
    const report = await parseReport(adapter, raw)

    const token = await setup.getToken()
    const api: Api = (step, method, path, body) =>
      githubFetch(setup.fetch, step, `${GITHUB_API}/repos/${setup.config.repo}${path}`, {
        method,
        headers: githubHeaders(`Bearer ${token}`),
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })

    let screenshotUrl: string | undefined
    let screenshotNote: string | undefined
    if (report.screenshot !== undefined) {
      try {
        screenshotUrl = await uploadScreenshot(setup, api, report.screenshot)
      } catch (error) {
        // Every step throws a FeedbackError naming the GitHub call and status.
        screenshotNote = `Screenshot upload failed: ${(error as Error).message}.`
      }
    }

    const created = await api('issue creation', 'POST', '/issues', {
      title: report.title,
      body: buildIssueBody(report, { screenshotUrl, screenshotNote }),
      labels: setup.config.labels ?? DEFAULT_LABELS,
    })
    if (!created.ok) throw githubError('issue creation', created.status)
    const issue = await readJsonObject(created, 'issue creation')
    const issueUrl = stringAt(issue, 'html_url')
    if (!issueUrl || typeof issue.number !== 'number') {
      throw githubError('issue creation', created.status)
    }
    return { issueUrl, issueNumber: issue.number }
  }
}
