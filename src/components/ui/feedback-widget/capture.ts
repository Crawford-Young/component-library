import { formatConsoleArgs, redactAndTruncate, redactUrl, truncate } from './redact'
import type { FeedbackConsoleEntry, FeedbackContext, FeedbackNetworkEntry } from './types'

const DEFAULT_LIMIT = 50
const DEFAULT_BODY_LIMIT = 2000
// The server rejects context strings over 8,000 characters (`FIELD_MAX`), so a kept body or
// console line plus its `… [truncated N chars]` marker must stay under it.
const MAX_BODY_LIMIT = 7900
const MAX_METHOD_LENGTH = 64
const HTTP_ERROR_STATUS = 400
const NETWORK_ERROR = 'network error'

type ConsoleLevel = FeedbackConsoleEntry['level']
type ConsoleMethod = (...args: unknown[]) => void

/** The XHR surface the capture touches: `open`/`send` are patched on the prototype. */
export interface FeedbackXhr extends EventTarget {
  readonly status: number
  readonly responseType: string
  readonly responseText: string
}

interface FeedbackXhrPrototype {
  open(this: FeedbackXhr, ...args: unknown[]): void
  send(this: FeedbackXhr, ...args: unknown[]): void
}

/** The globals the capture patches and reads. Defaults to `window`; tests pass a fake. */
export interface FeedbackCaptureTarget {
  fetch?: typeof fetch
  XMLHttpRequest?: { readonly prototype: FeedbackXhrPrototype }
  console: { error: ConsoleMethod; warn: ConsoleMethod }
  location?: { readonly href: string }
  navigator?: { readonly userAgent: string }
  innerWidth?: number
  innerHeight?: number
  devicePixelRatio?: number
}

export interface FeedbackCaptureOptions {
  /** Entries kept per buffer (network, console). Default 50. */
  readonly limit?: number
  /**
   * Max characters of an error body or console line. Default 2000; values above 7,900 are
   * clamped so a line plus its truncation marker fits the server's 8,000-character field limit.
   * The whole text (up to 1,000,000 characters) is redacted before it is cut.
   */
  readonly bodyLimit?: number
  /** Globals to patch. Default `window`; capture is a no-op without a window (SSR). */
  readonly target?: FeedbackCaptureTarget
  /** Clock in epoch ms. Default `Date.now`. */
  readonly now?: () => number
}

export interface FeedbackCapture {
  /**
   * Patches fetch, XHR and console.error/warn. Reference-counted: the globals are patched once
   * however often this is called, and restored when every returned release has run.
   */
  install(): () => void
  isInstalled(): boolean
  /** The buffers plus route, viewport, user agent and the given build SHA. */
  snapshot(buildSha?: string | null): FeedbackContext
  clear(): void
}

type MutableNetworkEntry = { -readonly [K in keyof FeedbackNetworkEntry]: FeedbackNetworkEntry[K] }

const NOOP = (): void => undefined

// html-to-image 1.11 (`lib/dataurl.js`) warns the URL of an inlined resource it failed to fetch,
// cache-bust timestamp included, as one string argument. A URL the screenshot library fetched
// never belongs in a report (#273; #271 made our own failure warn name-only for the same reason).
const SCREENSHOT_LIBRARY_WARN = /^(?:Resource ".*" not found|Failed to fetch resource: .*)$/
let screenshotWindows = 0

function isScreenshotLibraryWarn(level: ConsoleLevel, args: readonly unknown[]): boolean {
  return (
    screenshotWindows > 0 &&
    level === 'warn' &&
    args.length === 1 &&
    typeof args[0] === 'string' &&
    SCREENSHOT_LIBRARY_WARN.test(args[0])
  )
}

/**
 * Internal (not in the barrel): while any returned close has not run, every capture skips
 * html-to-image's fetched-resource warns. A close runs once; repeats are no-ops, so a stray second
 * call can never drive the counter below zero and silently turn the filter off. A counter, not a console patch, so
 * overlapping screenshots and a consumer's own later `console.warn` patch never fight over restore
 * order.
 */
export function openScreenshotWindow(): () => void {
  screenshotWindows += 1
  let closed = false
  return () => {
    if (closed) return
    closed = true
    screenshotWindows -= 1
  }
}

function pushBounded<T>(buffer: T[], item: T, limit: number): void {
  buffer.push(item)
  if (buffer.length > limit) buffer.splice(0, buffer.length - limit)
}

function describeFailure(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error)
}

function fetchTarget(input: RequestInfo | URL): { readonly url: string; readonly method?: string } {
  if (typeof input === 'string') return { url: input }
  if ('href' in input) return { url: input.href }
  return { url: input.url, method: input.method }
}

export function createFeedbackCapture(options: FeedbackCaptureOptions = {}): FeedbackCapture {
  const limit = options.limit ?? DEFAULT_LIMIT
  const bodyLimit = Math.min(options.bodyLimit ?? DEFAULT_BODY_LIMIT, MAX_BODY_LIMIT)
  const now = options.now ?? Date.now
  const network: MutableNetworkEntry[] = []
  const consoleEntries: FeedbackConsoleEntry[] = []
  let holds = 0
  let restore: () => void = NOOP

  const resolveTarget = (): FeedbackCaptureTarget | undefined =>
    options.target ??
    (typeof window === 'undefined' ? undefined : (window as unknown as FeedbackCaptureTarget))

  // Redacts the whole text first: a cut before redaction could split a credential from its key.
  const scrub = (text: string): string => redactAndTruncate(text, bodyLimit)

  function startEntry(method: string, url: string, base: string | undefined): MutableNetworkEntry {
    const entry: MutableNetworkEntry = {
      method: truncate(method.toUpperCase(), MAX_METHOD_LENGTH),
      path: redactUrl(url, base),
      status: null,
      durationMs: 0,
      startedAt: new Date(now()).toISOString(),
    }
    pushBounded(network, entry, limit)
    return entry
  }

  function finishEntry(entry: MutableNetworkEntry, started: number, status: number | null): void {
    entry.status = status
    entry.durationMs = now() - started
  }

  function patch(target: FeedbackCaptureTarget): () => void {
    const restorers: (() => void)[] = []
    const base = target.location?.href

    const originalFetch = target.fetch
    if (originalFetch) {
      target.fetch = async (input, init) => {
        const { url, method } = fetchTarget(input)
        const started = now()
        const entry = startEntry(init?.method ?? method ?? 'GET', url, base)
        let response: Response
        try {
          response = await originalFetch.call(target, input, init)
        } catch (error) {
          finishEntry(entry, started, null)
          entry.errorBody = scrub(describeFailure(error))
          throw error
        }
        finishEntry(entry, started, response.status)
        if (response.status >= HTTP_ERROR_STATUS) {
          // Read a clone in the background: the caller gets its response unread and undelayed.
          response
            .clone()
            .text()
            .then((body) => {
              entry.errorBody = scrub(body)
            }, NOOP)
        }
        return response
      }
      restorers.push(() => {
        target.fetch = originalFetch
      })
    }

    const xhrProto = target.XMLHttpRequest?.prototype
    if (xhrProto) {
      const { open, send } = xhrProto
      const opened = new WeakMap<FeedbackXhr, { readonly method: string; readonly url: string }>()
      xhrProto.open = function (this: FeedbackXhr, ...args: unknown[]): void {
        opened.set(this, { method: String(args[0]), url: String(args[1]) })
        open.apply(this, args)
      }
      xhrProto.send = function (this: FeedbackXhr, ...args: unknown[]): void {
        const request = opened.get(this)
        if (request) {
          const started = now()
          const entry = startEntry(request.method, request.url, base)
          this.addEventListener(
            'loadend',
            () => {
              const status = this.status === 0 ? null : this.status
              finishEntry(entry, started, status)
              if (status === null) entry.errorBody = NETWORK_ERROR
              else if (
                status >= HTTP_ERROR_STATUS &&
                (this.responseType === '' || this.responseType === 'text')
              )
                entry.errorBody = scrub(this.responseText)
            },
            { once: true },
          )
        }
        send.apply(this, args)
      }
      restorers.push(() => {
        xhrProto.open = open
        xhrProto.send = send
      })
    }

    const targetConsole = target.console
    for (const level of ['error', 'warn'] as const satisfies readonly ConsoleLevel[]) {
      const original = targetConsole[level]
      targetConsole[level] = (...args: unknown[]): void => {
        // Skipped from the report only: the line still reaches the real console below, because
        // the developer's own devtools are where a 404ing asset should be seen, as without us.
        if (isScreenshotLibraryWarn(level, args)) {
          original.apply(targetConsole, args)
          return
        }
        try {
          const message = scrub(formatConsoleArgs(args))
          pushBounded(consoleEntries, { level, message, at: new Date(now()).toISOString() }, limit)
        } catch {
          // Capture is best effort: the app's console call must never fail because of it.
        }
        original.apply(targetConsole, args)
      }
      restorers.push(() => {
        targetConsole[level] = original
      })
    }

    return () => {
      for (const undo of restorers) undo()
    }
  }

  return {
    install() {
      const target = resolveTarget()
      if (!target) return NOOP
      holds += 1
      if (holds === 1) restore = patch(target)
      let released = false
      return () => {
        if (released) return
        released = true
        holds -= 1
        if (holds === 0) {
          restore()
          restore = NOOP
        }
      }
    },
    isInstalled: () => holds > 0,
    snapshot(buildSha = null) {
      const target = resolveTarget()
      return {
        route: target?.location ? redactUrl(target.location.href) : '/',
        viewport: {
          width: target?.innerWidth ?? 0,
          height: target?.innerHeight ?? 0,
          devicePixelRatio: target?.devicePixelRatio ?? 1,
        },
        userAgent: target?.navigator?.userAgent ?? '',
        buildSha,
        network: network.map((entry) => ({ ...entry })),
        console: consoleEntries.map((entry) => ({ ...entry })),
      }
    },
    clear() {
      network.length = 0
      consoleEntries.length = 0
    },
  }
}

let shared: FeedbackCapture | undefined

/** The app-wide capture `installFeedbackCapture` installs and `FeedbackWidget` reads. */
export function getFeedbackCapture(): FeedbackCapture {
  shared ??= createFeedbackCapture()
  return shared
}

/**
 * Starts the shared capture as early as possible (e.g. in a root client component's effect) so
 * requests made before the owner opens the widget are in the report. Returns a release.
 */
export function installFeedbackCapture(): () => void {
  return getFeedbackCapture().install()
}
