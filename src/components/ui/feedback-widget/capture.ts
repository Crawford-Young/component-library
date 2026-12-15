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

// A URL the screenshot library fetched never belongs in a report (#273, #328; #271 made our own
// failure warn name-only for the same reason). html-to-image 1.11 (`lib/dataurl.js`) warns, as one
// string argument, the URL of an inlined resource it failed to fetch (cache-bust timestamp
// included) or the fetch error's `message`. Chromium 158 (run) names the URL in that message only
// when it rejects the URL itself (credentials in it, or unparseable): `Failed to execute 'fetch'
// on 'Window': …`, network failures read "Failed to fetch". Gecko's URL errors carry its WebIDL
// binding prefix `Window.fetch: `; its network failure ("NetworkError when attempting to fetch
// resource.") and Safari's ("Load failed") name no URL (neither engine run here). Messages with no
// URL stay in the report as diagnostics.
const SCREENSHOT_LIBRARY_WARN =
  /^(?:Resource ".*" not found|Failed to fetch resource: .*|Failed to execute 'fetch' on 'Window': .*|Window\.fetch: .*)$/

// html-to-image 1.11 `lib/embed-webfonts.js` :161, :169, :186, :189 and :203 (`es` :96-:135),
// each two arguments: these messages name a stylesheet URL, a rule (with its `url(…)`s), or carry
// an error naming the URL that failed. The second argument is whatever html-to-image caught (an
// Error, a DOMException or a FileReader event), so only :161 and :169 pin its type.
const INSERT_RULE_ERROR = 'Error inserting rule from remote css'
const LOAD_CSS_ERROR = 'Error loading remote css'
const ANY_DETAIL_ERRORS: ReadonlySet<string> = new Set([
  'Error loading remote stylesheet',
  'Error inlining remote css file',
])
const READ_RULES_ERROR = /^Error while reading CSS rules from .*$/
// html-to-image logs these as (message, detail); its insert-rule detail is { rule, error }.
const LIBRARY_ERROR_ARGS = 2
const INSERT_RULE_DETAIL_KEYS = 2

/**
 * Internal (not in the barrel): the `fetchRequestInit` the screenshot hands html-to-image, which
 * passes it to `fetch(url, init)` as is (1.11.13, `lib` and `es` `dataurl.js` / `embed-webfonts.js`:
 * never spread or copied), so a request carrying this exact object is html-to-image's own and the
 * capture leaves it out. Compared by reference, so an app request is never mistaken for one,
 * whatever its init holds; not a header, which would cost a CORS preflight and reach third-party
 * servers. Empty, so the requests go out exactly as with html-to-image's default.
 */
export const SCREENSHOT_FETCH_INIT: RequestInit = Object.freeze({})

// One entry per open window: resolves the stylesheet URLs its screenshot may fetch without an
// init. Read at fetch time, not when the window opens, so a sheet that loads mid-capture (during
// the lazy import or the clone) is still covered (#334).
const screenshotWindows = new Set<() => readonly string[]>()

function isScreenshotLibraryWarn(level: ConsoleLevel, args: readonly unknown[]): boolean {
  return (
    screenshotWindows.size > 0 &&
    level === 'warn' &&
    args.length === 1 &&
    typeof args[0] === 'string' &&
    SCREENSHOT_LIBRARY_WARN.test(args[0])
  )
}

function isInsertRuleDetail(detail: unknown): boolean {
  if (typeof detail !== 'object' || detail === null) return false
  const keys = Object.keys(detail)
  return (
    keys.length === INSERT_RULE_DETAIL_KEYS &&
    keys.includes('error') &&
    typeof (detail as { readonly rule?: unknown }).rule === 'string'
  )
}

function isScreenshotLibraryError(level: ConsoleLevel, args: readonly unknown[]): boolean {
  if (screenshotWindows.size === 0 || level !== 'error' || args.length !== LIBRARY_ERROR_ARGS)
    return false
  const [message, detail] = args
  if (typeof message !== 'string') return false
  if (message === INSERT_RULE_ERROR) return isInsertRuleDetail(detail)
  if (message === LOAD_CSS_ERROR) return typeof detail === 'string'
  return ANY_DETAIL_ERRORS.has(message) || READ_RULES_ERROR.test(message)
}

// html-to-image fetches a stylesheet (an `@import`, or a cross-origin sheet whose rules it cannot
// read) with `fetch(url)`: no init, so the marker cannot reach it. That request is matched on its
// shape instead, during a window only: a string URL, no init, one of the window's sheet URLs as
// they are when the request is made.
function isScreenshotLibraryFetch(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
): boolean {
  if (init === SCREENSHOT_FETCH_INIT) return true
  if (init !== undefined || typeof input !== 'string') return false
  for (const stylesheetUrls of screenshotWindows) if (stylesheetUrls().includes(input)) return true
  return false
}

/**
 * Internal (not in the barrel): while any returned close has not run, every capture skips
 * html-to-image's fetched-resource warns, its stylesheet `console.error` lines, and init-less
 * fetches of a URL `stylesheetUrls` returns when the fetch is made (called only for those, and
 * only while this window is open). A close runs once; repeats are no-ops, so a stray second call
 * can never close another window and silently turn the filter off. A registry, not a console or
 * fetch patch, so overlapping screenshots and a consumer's own later patch never fight over
 * restore order.
 */
export function openScreenshotWindow(stylesheetUrls: () => readonly string[]): () => void {
  // A fresh entry per window: overlapping screenshots pass the same resolver, which the set would
  // hold once, so the first close would end both windows.
  const entry = (): readonly string[] => stylesheetUrls()
  screenshotWindows.add(entry)
  return () => {
    screenshotWindows.delete(entry)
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
        if (isScreenshotLibraryFetch(input, init)) return originalFetch.call(target, input, init)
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
        if (isScreenshotLibraryWarn(level, args) || isScreenshotLibraryError(level, args)) {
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
