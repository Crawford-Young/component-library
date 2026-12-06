import type {
  FeedbackConsoleEntry,
  FeedbackContext,
  FeedbackNetworkEntry,
  FeedbackReport,
  FeedbackViewport,
} from '../components/ui/feedback-widget/types'
import { FeedbackError } from './errors'

const HTTP_BAD_REQUEST = 400
// GitHub's issue title limit.
const TITLE_MAX = 256
const TEXT_MAX = 20_000
// Context strings (route, user agent, paths, captured bodies); the widget truncates to ~2,000.
const FIELD_MAX = 8_000
// The widget keeps ~50 of each; leave room for an app that raises its buffer.
const ENTRIES_MAX = 200
// ~6 MB PNG, above any serverless body limit, so only a hand-crafted request can reach it.
const SCREENSHOT_MAX = 8_000_000
const PNG_DATA_URL = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/

type Fields = Record<string, unknown>

function invalid(path: string, message: string): FeedbackError {
  return new FeedbackError(HTTP_BAD_REQUEST, 'invalid_request', `${path}: ${message}`)
}

function object(value: unknown, path: string): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw invalid(path, 'expected an object')
  }
  return value as Fields
}

function string(value: unknown, path: string, max: number): string {
  if (typeof value !== 'string') throw invalid(path, 'expected a string')
  if (value.length > max) throw invalid(path, `at most ${max} characters`)
  return value
}

function finite(value: unknown, path: string, nullable = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw invalid(path, `expected a finite number${nullable ? ' or null' : ''}`)
  }
  return value
}

function list<T>(value: unknown, path: string, item: (raw: unknown, path: string) => T): T[] {
  if (!Array.isArray(value)) throw invalid(path, 'expected an array')
  if (value.length > ENTRIES_MAX) throw invalid(path, `at most ${ENTRIES_MAX} entries`)
  return value.map((raw, index) => item(raw, `${path}[${index}]`))
}

function networkEntry(raw: unknown, path: string): FeedbackNetworkEntry {
  const entry = object(raw, path)
  return {
    method: string(entry.method, `${path}.method`, FIELD_MAX),
    path: string(entry.path, `${path}.path`, FIELD_MAX),
    status: entry.status === null ? null : finite(entry.status, `${path}.status`, true),
    durationMs: finite(entry.durationMs, `${path}.durationMs`),
    startedAt: string(entry.startedAt, `${path}.startedAt`, FIELD_MAX),
    ...(entry.errorBody === undefined
      ? {}
      : { errorBody: string(entry.errorBody, `${path}.errorBody`, FIELD_MAX) }),
  }
}

function consoleEntry(raw: unknown, path: string): FeedbackConsoleEntry {
  const entry = object(raw, path)
  if (entry.level !== 'error' && entry.level !== 'warn') {
    throw invalid(`${path}.level`, 'expected "error" or "warn"')
  }
  return {
    level: entry.level,
    message: string(entry.message, `${path}.message`, FIELD_MAX),
    at: string(entry.at, `${path}.at`, FIELD_MAX),
  }
}

function viewport(raw: unknown, path: string): FeedbackViewport {
  const value = object(raw, path)
  return {
    width: finite(value.width, `${path}.width`),
    height: finite(value.height, `${path}.height`),
    devicePixelRatio: finite(value.devicePixelRatio, `${path}.devicePixelRatio`),
  }
}

function context(raw: unknown): FeedbackContext {
  const value = object(raw, 'context')
  if (value.buildSha !== null && typeof value.buildSha !== 'string') {
    throw invalid('context.buildSha', 'expected a string or null')
  }
  return {
    route: string(value.route, 'context.route', FIELD_MAX),
    viewport: viewport(value.viewport, 'context.viewport'),
    userAgent: string(value.userAgent, 'context.userAgent', FIELD_MAX),
    buildSha:
      value.buildSha === null ? null : string(value.buildSha, 'context.buildSha', FIELD_MAX),
    network: list(value.network, 'context.network', networkEntry),
    console: list(value.console, 'context.console', consoleEntry),
  }
}

function screenshot(value: unknown): { screenshot?: string } {
  if (value === undefined) return {}
  const url = string(value, 'screenshot', SCREENSHOT_MAX)
  if (!PNG_DATA_URL.test(url)) throw invalid('screenshot', 'expected a PNG data URL')
  return { screenshot: url }
}

/**
 * The default `adapter.parse`: validates an untrusted request body as a `FeedbackReport`, keeping
 * only known fields. Throws a 400 `invalid_request` naming the first bad field.
 */
export function parseFeedbackReport(raw: unknown): FeedbackReport {
  const body = object(raw, 'report')
  const title = string(body.title, 'title', Number.POSITIVE_INFINITY).trim()
  if (!title) throw invalid('title', 'required')
  if (title.length > TITLE_MAX) throw invalid('title', `at most ${TITLE_MAX} characters`)
  return {
    title,
    description: string(body.description, 'description', TEXT_MAX),
    ...(body.expectedVsActual === undefined
      ? {}
      : { expectedVsActual: string(body.expectedVsActual, 'expectedVsActual', TEXT_MAX) }),
    ...screenshot(body.screenshot),
    context: context(body.context),
  }
}
