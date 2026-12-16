import { formatConsoleArgs, redactAndTruncate, redactUrl, truncate } from './redact'
import type { FeedbackConsoleEntry, FeedbackContext, FeedbackNetworkEntry } from './types'

const DEFAULT_LIMIT = 50
const DEFAULT_BODY_LIMIT = 2000
// The server rejects context strings over 8,000 characters (`FIELD_MAX`), so a kept body or
// console line plus its `… [truncated N chars]` marker must stay under it.
const MAX_BODY_LIMIT = 7900
const MAX_METHOD_LENGTH = 64
// Recorded for a method the app passed as a non-string: stringifying it would run its toString.
const UNKNOWN_METHOD = '?'
const HTTP_ERROR_STATUS = 400
const NETWORK_ERROR = 'network error'
// XMLHttpRequest.OPENED: open() ran and no response is in yet.
const XHR_OPENED = 1
// XMLHttpRequest.DONE: the response is complete (or failed), and loadend is on its way.
const XHR_DONE = 4

type ConsoleLevel = FeedbackConsoleEntry['level']
type ConsoleMethod = (...args: unknown[]) => void

/** The XHR surface the capture touches: `open`/`send` are patched on the prototype. */
export interface FeedbackXhr extends EventTarget {
  readonly status: number
  readonly responseType: string
  readonly responseText: string
}

/** `readyState` is read only to tell a finished request from one still in flight. */
interface XhrState extends FeedbackXhr {
  readonly readyState?: unknown
}

/**
 * A sent XHR's capture, closed once: by its loadend, by a re-open of the XHR, or by the release
 * of the patch that made it.
 */
interface SentXhr {
  /** Records the outcome the XHR reports now (status, error body). */
  readonly settle: () => void
  /** Records a request a re-open cancelled. */
  readonly cancel: () => void
  /** Stops listening: the native send threw, so the request is never recorded. */
  readonly drop: () => void
  /** Records the entry once the native send returned, before any request a listener sent inside it. */
  readonly commit: () => void
}

type XhrMethodName = 'open' | 'send' | 'abort'

interface FeedbackXhrPrototype {
  open(this: FeedbackXhr, ...args: unknown[]): void
  send(this: FeedbackXhr, ...args: unknown[]): void
}

/** A prototype's `abort`, patched when present: it is read from the prototype at install. */
interface AbortableXhrPrototype extends FeedbackXhrPrototype {
  abort?: (this: FeedbackXhr, ...args: unknown[]) => void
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
   * The whole text (up to 150,000 characters) is redacted before it is cut.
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

/** A request as the patches read it: its URL and, from a Request or init, its method. */
interface RequestTarget {
  readonly url: string
  readonly method?: unknown
}

/**
 * An XHR's last open through the patch, until a send uses it. Its listeners mark it used when the
 * XHR starts a request or changes state without the patch (a native send or open saved before
 * install), so a later send never records it for a request it did not describe (#500).
 */
interface OpenedXhr {
  readonly target: RequestTarget
  used: boolean
  /** Stops listening; best effort, as a listener left in place only marks the open used. */
  readonly unwatch: () => void
}

/** A recorded request still in flight, with the clock reading it started at. */
interface OpenEntry {
  readonly entry: MutableNetworkEntry
  readonly started: number
}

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
  for (const stylesheetUrls of screenshotWindows) {
    try {
      if (stylesheetUrls().includes(input)) return true
    } catch {
      // A resolver that throws can't say the request isn't html-to-image's: leave it out (#481).
      return true
    }
  }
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

/** Drops the oldest items past `limit`. */
function trimBuffer<T>(buffer: T[], limit: number): void {
  if (buffer.length > limit) buffer.splice(0, buffer.length - limit)
}

function pushBounded<T>(buffer: T[], item: T, limit: number): void {
  buffer.push(item)
  trimBuffer(buffer, limit)
}

function isObjectLike(value: unknown): value is object {
  return (typeof value === 'object' && value !== null) || typeof value === 'function'
}

/**
 * A rejection reason as text, without running app code: a primitive as `String` reads it (no
 * `toString` is involved), an Error by its own string `name` and `message`, anything else by its
 * type alone (`[object]`, `[function]`), never by its `toString` or `valueOf`.
 */
function describeFailure(error: unknown): string {
  if (!isObjectLike(error)) return String(error)
  try {
    if (error instanceof Error) {
      const { name, message } = error
      if (typeof name === 'string' && typeof message === 'string') return `${name}: ${message}`
    }
  } catch {
    // A revoked Proxy or a throwing getter: described by its type below.
  }
  return `[${typeof error}]`
}

/**
 * A URL argument as recorded, where reading it runs no app code: a primitive as the platform
 * stringifies it (`fetch(null)` requests `null` relative to the page), a URL-like object by its
 * string `href` (a real `URL`'s `toString`; a look-alike object's may differ, so its recorded URL
 * may not be the one sent). Any other object (functions included) is `undefined`.
 */
function urlOf(input: unknown): string | undefined {
  if (!isObjectLike(input)) return String(input)
  const { href } = input as { readonly href?: unknown }
  return typeof href === 'string' ? href : undefined
}

/**
 * The URL (and a Request's method) fetch is called with; an object that is neither URL-like
 * (`href`) nor Request-like (`url`) is left out. Only properties are read: the capture never
 * calls an input's `toString` or `valueOf`.
 */
function fetchTarget(input: unknown): RequestTarget | undefined {
  const url = urlOf(input)
  if (url !== undefined) return { url }
  const request = input as { readonly url?: unknown; readonly method?: unknown }
  return typeof request.url === 'string' ? { url: request.url, method: request.method } : undefined
}

/** The method as recorded: a string upper-cased and capped, anything else `?` (never coerced). */
function methodName(method: unknown): string {
  return typeof method === 'string'
    ? truncate(method.toUpperCase(), MAX_METHOD_LENGTH)
    : UNKNOWN_METHOD
}

/**
 * Records a sent XHR's outcome when it is DONE, before a native call resets it. Best effort: a
 * throw here must never keep the app's own open or abort from running.
 */
function settleIfDone(xhr: FeedbackXhr, request: SentXhr): void {
  try {
    if ((xhr as XhrState).readyState === XHR_DONE) request.settle()
  } catch {
    // Capture is best effort: the entry keeps no outcome.
  }
}

// What a request start or a state change fires: loadstart for an asynchronous send,
// readystatechange for a synchronous one (at DONE) and for an open from any state but OPENED.
// Never loadend: Chromium delivers a request's loadend at OPENED after a re-open from its onload.
const OPEN_USED_EVENTS = ['loadstart', 'readystatechange'] as const

/**
 * Records `target` as the open of `xhr` in `opened`, listening for the events that use it up. An
 * XHR whose listeners can't be added keeps the open unwatched, as before #500.
 */
function watchOpen(
  xhr: FeedbackXhr,
  target: RequestTarget,
  opened: WeakMap<FeedbackXhr, OpenedXhr>,
  pending: PendingOpens,
): OpenedXhr {
  let watching = true
  const use = (): void => {
    record.used = true
    record.unwatch()
    if (opened.get(xhr) === record) opened.delete(xhr)
  }
  const record: OpenedXhr = {
    target,
    used: false,
    unwatch: () => {
      watching = false
      pending.delete(ref)
      for (const type of OPEN_USED_EVENTS) {
        try {
          xhr.removeEventListener(type, use)
        } catch {
          // Left in place: it only marks this open used.
        }
      }
    },
  }
  // Registered and recorded before the listeners go on, so whatever an app runs from
  // addEventListener finds this open: a listener it fires uses it up (and takes it out of
  // `opened`), a re-open replaces it, a release unwatches it (#521). Once it is unwatched, no
  // further listener goes on.
  const ref = pending.add(record)
  opened.set(xhr, record)
  try {
    for (const type of OPEN_USED_EVENTS) {
      if (!watching) break
      xhr.addEventListener(type, use)
    }
  } catch {
    // Unwatched: the open is used up only by a send through the patch.
  }
  return record
}

const PENDING_PRUNE_FLOOR = 64
// The registry is pruned again once it holds this many times the entries left after a prune.
const PENDING_PRUNE_GROWTH = 2

// ES2021. This repo's lib stops at ES2020, and an ES2020 engine has no WeakRef at all.
interface WeakRef<T extends object> {
  deref(): T | undefined
}
declare const WeakRef: (new <T extends object>(target: T) => WeakRef<T>) | undefined

/**
 * The opens still watched, for release to unwatch. Held by WeakRef: the record is reachable only
 * through its XHR (the map entry and the listeners), so an XHR the app drops unsent is still
 * collected, as on main. A Set of the records would pin every such XHR until release. An entry
 * drops when its open is unwatched; the ones whose open was collected are pruned as the set
 * doubles, so it stays proportional to the opens alive. An engine without WeakRef registers
 * nothing, as on main: release then leaves an unsent open's watchers in place.
 */
class PendingOpens {
  private readonly refs = new Set<WeakRef<OpenedXhr>>()
  private pruneAt = PENDING_PRUNE_FLOOR

  /** Registers `record`; its ref is what `delete` takes, undefined where nothing was registered. */
  add(record: OpenedXhr): WeakRef<OpenedXhr> | undefined {
    if (typeof WeakRef !== 'function') return undefined
    const ref = new WeakRef(record)
    this.refs.add(ref)
    if (this.refs.size < this.pruneAt) return ref
    for (const held of this.refs) if (held.deref() === undefined) this.refs.delete(held)
    this.pruneAt = Math.max(PENDING_PRUNE_FLOOR, this.refs.size * PENDING_PRUNE_GROWTH)
    return ref
  }

  /** Forgets `ref`, an open that is unwatched. */
  delete(ref: WeakRef<OpenedXhr> | undefined): void {
    if (ref) this.refs.delete(ref)
  }

  /** Unwatches every open still pending, then forgets them. */
  releaseAll(): void {
    for (const held of [...this.refs]) held.deref()?.unwatch()
    this.refs.clear()
  }
}

/** True when `xhr` reads OPENED; false when it reads anything else or its getter throws. */
function isOpened(xhr: FeedbackXhr): boolean {
  try {
    return (xhr as XhrState).readyState === XHR_OPENED
  } catch {
    return false
  }
}

/**
 * Whether `name` is the prototype's own property, so an undo knows whether to put it back or to
 * delete the copy its patch created. A check that throws (a Proxy trap) counts as own: the undo
 * then assigns the original back, as it always did.
 */
function ownsMethod(proto: object, name: XhrMethodName): boolean {
  try {
    return Object.prototype.hasOwnProperty.call(proto, name)
  } catch {
    return true
  }
}

/** Deletes `name`, reporting false where the delete fails or throws (a Proxy trap). */
function deletesMethod(proto: object, name: XhrMethodName): boolean {
  try {
    return Reflect.deleteProperty(proto, name)
  } catch {
    return false
  }
}

/**
 * The undo for patching `name`, read before the patch: an own method is assigned back; an
 * inherited one has the own copy the patch created deleted, so the prototype is as it was (#491).
 * One the patch replaced through an inherited setter (no own copy), or whose copy can't be deleted
 * (a prototype sealed since, a Proxy refusing it or throwing), is assigned back, as it always was.
 */
function methodRestorer(
  proto: AbortableXhrPrototype,
  name: XhrMethodName,
  original: AbortableXhrPrototype[XhrMethodName],
): () => void {
  const wasOwn = ownsMethod(proto, name)
  return () => {
    // Checked again after the delete: a Proxy may report a delete it did not make.
    if (
      !wasOwn &&
      ownsMethod(proto, name) &&
      deletesMethod(proto, name) &&
      !ownsMethod(proto, name)
    )
      return
    ;(proto as Record<XhrMethodName, unknown>)[name] = original
  }
}

export function createFeedbackCapture(options: FeedbackCaptureOptions = {}): FeedbackCapture {
  const limit = options.limit ?? DEFAULT_LIMIT
  const bodyLimit = Math.min(options.bodyLimit ?? DEFAULT_BODY_LIMIT, MAX_BODY_LIMIT)
  const now = options.now ?? Date.now
  const network: MutableNetworkEntry[] = []
  // Network entries pushed so far: an XHR entry recorded once its native send returns goes in
  // ahead of the entries pushed while that send ran (a nested send from loadstart).
  let pushes = 0
  const pushNetwork = (entry: MutableNetworkEntry): void => {
    pushes += 1
    pushBounded(network, entry, limit)
  }
  const consoleEntries: FeedbackConsoleEntry[] = []
  let holds = 0
  let restore: () => void = NOOP

  const resolveTarget = (): FeedbackCaptureTarget | undefined =>
    options.target ??
    (typeof window === 'undefined' ? undefined : (window as unknown as FeedbackCaptureTarget))

  // Redacts the whole text first: a cut before redaction could split a credential from its key.
  const scrub = (text: string): string => redactAndTruncate(text, bodyLimit)

  /**
   * An entry for the request `read` describes, or nothing when it describes none or anything
   * throws (a broken clock, an odd input): the request itself always goes out as without capture.
   */
  function startEntry(
    read: () => RequestTarget | undefined,
    base: string | undefined,
  ): OpenEntry | undefined {
    try {
      const request = read()
      if (!request) return undefined
      const started = now()
      const entry: MutableNetworkEntry = {
        method: methodName(request.method),
        path: redactUrl(request.url, base),
        status: null,
        durationMs: 0,
        startedAt: new Date(started).toISOString(),
      }
      return { entry, started }
    } catch {
      return undefined
    }
  }

  /** Sets the status; the duration stays 0 when the clock throws or reads a non-number. */
  function finishEntry({ entry, started }: OpenEntry, status: number | null): void {
    entry.status = status
    try {
      const duration = now() - started
      if (Number.isFinite(duration)) entry.durationMs = duration
    } catch {
      // Best effort: the status is what the report needs.
    }
  }

  /**
   * Status and, for an error, a background read of a clone's body. The inner fetch may be an app
   * wrapper resolving with anything (`undefined`, a used body): only a numeric status is kept, and
   * anything that throws leaves the entry as it is.
   */
  function recordResponse(pending: OpenEntry, response: unknown): void {
    try {
      const { status } = response as { readonly status?: unknown }
      if (typeof status !== 'number') {
        finishEntry(pending, null)
        return
      }
      finishEntry(pending, status)
      if (status >= HTTP_ERROR_STATUS) {
        // Read a clone in the background: the caller gets its response unread and undelayed.
        ;(response as Response)
          .clone()
          .text()
          .then((body) => {
            pending.entry.errorBody = scrub(body)
          }, NOOP)
      }
    } catch {
      // Best effort: the caller still gets exactly what the inner fetch resolved with.
    }
  }

  /** Applies every patch, registering each one's restorer as soon as it is in place. */
  function applyPatches(target: FeedbackCaptureTarget, restorers: (() => void)[]): void {
    const base = target.location?.href

    const originalFetch = target.fetch
    if (originalFetch) {
      // Rest arguments, so the real fetch gets exactly the caller's arguments (count included).
      target.fetch = async (...args: Parameters<typeof fetch>) => {
        const [input, init] = args
        if (isScreenshotLibraryFetch(input, init)) return originalFetch.apply(target, args)
        const pending = startEntry(() => {
          const request = fetchTarget(input)
          if (!request) return undefined
          // An init method that is present (even null) is the one fetch uses, as in WebIDL.
          const initMethod = init?.method
          const method = initMethod === undefined ? (request.method ?? 'GET') : initMethod
          return { url: request.url, method }
        }, base)
        if (!pending) return originalFetch.apply(target, args)
        pushNetwork(pending.entry)
        let response: Response
        try {
          response = await originalFetch.apply(target, args)
        } catch (error) {
          finishEntry(pending, null)
          pending.entry.errorBody = scrub(describeFailure(error))
          throw error
        }
        recordResponse(pending, response)
        return response
      }
      restorers.push(() => {
        target.fetch = originalFetch
      })
    }

    const xhrProto: AbortableXhrPrototype | undefined = target.XMLHttpRequest?.prototype
    if (xhrProto) {
      const { open, send } = xhrProto
      // An abort getter that throws leaves abort unpatched, as one that can't be replaced does.
      let abort: AbortableXhrPrototype['abort']
      try {
        abort = xhrProto.abort
      } catch {
        abort = undefined
      }
      // The method and URL of each XHR's last open through the patch, until a send uses them: a
      // later send after an open the patch never saw (a native open saved before install) then
      // records nothing instead of this open's method and URL (#496). Replaced on release: open
      // is native again, so no open from before it is trusted by a send through a kept patch.
      let opened = new WeakMap<FeedbackXhr, OpenedXhr>()
      const pending = new PendingOpens()
      // Successful opens of each XHR through the patch, so a send can tell whether one ran inside it.
      const opens = new WeakMap<FeedbackXhr, number>()
      // The request each XHR sent last, registered before the native send runs.
      const sent = new WeakMap<FeedbackXhr, SentXhr>()
      // Retired by this patch's undo: a request tracked before it never finishes its entry, even
      // after a reinstall (#486). A flag, not a set of requests, so a loadend that never reaches
      // this patch's listener (stopImmediatePropagation) can't keep its XHR alive; a fresh one
      // after each undo, so a request through a patch still reachable after release is recorded.
      let epoch = { retired: false }

      /** Starts recording the request `xhr` is about to send; nothing when its open is unknown. */
      function track(xhr: FeedbackXhr, target: RequestTarget | undefined): SentXhr | undefined {
        const pending = startEntry(() => target, base)
        if (!pending) return undefined
        const { entry } = pending
        const tracked = epoch
        const mark = pushes
        let closed = false
        /** Stops listening; false when the entry was already closed. */
        const close = (): boolean => {
          if (closed) return false
          closed = true
          // Best effort: a listener left in place finds the entry closed and does nothing, and a
          // native call that already ran must never throw because of it.
          try {
            xhr.removeEventListener('loadend', settle)
          } catch {
            // Kept listening; `closed` already stops it.
          }
          return true
        }
        const cancel = (): void => {
          if (!close()) return
          finishEntry(pending, null)
          entry.errorBody = NETWORK_ERROR
        }
        const settle = (): void => {
          if (tracked.retired) {
            close()
            return
          }
          // A newer request was sent after an open the patch never saw (a native open saved
          // before install): that open cancelled this one, and this loadend is the newer one's.
          if (sent.get(xhr) !== request) {
            cancel()
            return
          }
          // A genuine loadend arrives at DONE, or at UNSENT after an abort() once DONE. Chromium
          // delivers a request's loadend after a re-send from its onload, at OPENED: that one
          // belongs to the request already settled.
          if ((xhr as XhrState).readyState === XHR_OPENED || !close()) return
          const status = xhr.status === 0 ? null : xhr.status
          finishEntry(pending, status)
          if (status === null) entry.errorBody = NETWORK_ERROR
          else if (
            status >= HTTP_ERROR_STATUS &&
            (xhr.responseType === '' || xhr.responseType === 'text')
          )
            entry.errorBody = scrub(xhr.responseText)
        }
        const drop = (): void => {
          close()
        }
        const commit = (): void => {
          pushes += 1
          // Ahead of the entries pushed while the native send ran, as many as are still held.
          network.splice(Math.max(0, network.length - (pushes - 1 - mark)), 0, entry)
          trimBuffer(network, limit)
        }
        const request: SentXhr = { settle, cancel, drop, commit }
        // Listening before the native send: a synchronous request fires loadend inside it. Its
        // entry goes into the buffer once the send returns: one that throws records nothing. An
        // XHR that refuses the listener is sent unrecorded.
        try {
          xhr.addEventListener('loadend', settle)
        } catch {
          return undefined
        }
        return request
      }

      const undoOpen = methodRestorer(xhrProto, 'open', open)
      // Native open runs first and alone decides what is sent: a throwing open changes nothing,
      // so the last successful open's request is still the one a send makes.
      xhrProto.open = function (this: FeedbackXhr, ...args: unknown[]): void {
        const request = sent.get(this)
        // A request that already finished (re-opened from a load listener that runs before ours)
        // keeps its outcome: it is read now, since native open resets the status.
        if (request) settleIfDone(this, request)
        open.apply(this, args)
        opens.set(this, (opens.get(this) ?? 0) + 1)
        // A successful open ends a request in flight without firing loadend (XHR spec), as
        // abort() would but silently: it is recorded the way an abort's status 0 is, a network
        // error, and its loadend listener is removed so the next request can't finish it.
        request?.cancel()
        sent.delete(this)
        // Native open already ran, so an unreadable URL (a throwing href getter) must not throw.
        let url: string | undefined
        try {
          url = urlOf(args[1])
        } catch {
          url = undefined
        }
        // This open replaces the last one, whose listeners go.
        opened.get(this)?.unwatch()
        if (url === undefined) opened.delete(this)
        else watchOpen(this, { method: args[0], url }, opened, pending)
      }
      restorers.push(undoOpen)
      const undoSend = methodRestorer(xhrProto, 'send', send)
      xhrProto.send = function (this: FeedbackXhr, ...args: unknown[]): void {
        // Registered before the native send, which fires loadstart (and a synchronous request's
        // loadend) inside it: a re-open or a nested send from a listener there finds this
        // request, not the previous one (#490).
        const previous = sent.get(this)
        // This send uses up the open, before the native send, so an open from a listener inside
        // it is kept for the next send. The map is the one this send read, so an open from before
        // a release inside the native send is never put back where a later send would trust it.
        const map = opened
        const last = map.get(this)
        const opensBefore = opens.get(this)
        map.delete(this)
        const request = track(this, last?.target)
        if (request) sent.set(this, request)
        else sent.delete(this)
        try {
          send.apply(this, args)
        } catch (error) {
          // Left unrecorded: a second send or one before open made no request (a synchronous
          // request that fails also throws here, and is the one request this drops). The
          // request already in flight, if any, stays the one a re-open closes, unless a listener
          // inside the native send already sent a newer one.
          request?.drop()
          if (sent.get(this) === request) {
            if (previous) sent.set(this, previous)
            else sent.delete(this)
          }
          // A send that threw before starting a request (still OPENED, no open of this XHR
          // through the patch inside it, no request start or state change seen) left the open
          // for the next send, still watched.
          if (last && !last.used && opens.get(this) === opensBefore && isOpened(this)) {
            map.set(this, last)
          } else last?.unwatch()
          throw error
        }
        last?.unwatch()
        // A send succeeds only on an XHR opened again since `previous` was sent: by an open the
        // patch never saw if `previous` is still open, which cancelled it (#486).
        previous?.cancel()
        request?.commit()
      }
      restorers.push(undoSend, () => {
        epoch.retired = true
        epoch = { retired: false }
        opened = new WeakMap()
        pending.releaseAll()
      })
      if (abort) {
        // abort() once DONE resets the status to 0, and from readystatechange no loadend follows:
        // a finished request is read first, as a re-open does. One in flight ends with a loadend.
        // Only an XHR this capture sent is read: native abort alone judges any other `this`.
        const patched = function (this: FeedbackXhr, ...args: unknown[]): unknown {
          const request = sent.get(this)
          if (request) settleIfDone(this, request)
          return abort.apply(this, args)
        }
        const undoAbort = methodRestorer(xhrProto, 'abort', abort)
        // An accessor abort with a setter is replaced through it; a read-only one (no setter, or
        // not writable) keeps its own, and the other patches still work.
        try {
          xhrProto.abort = patched
          restorers.push(undoAbort)
        } catch {
          // Left unpatched: a request aborted once DONE is read only by a loadend, if one follows.
        }
      }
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
  }

  /**
   * Patches `target`, returning the undo. A patch that throws (a frozen prototype) first undoes
   * the ones already applied, then rethrows its own error. Every undo runs even when one throws
   * (an app setter); the undo then rethrows the first such error.
   */
  function patch(target: FeedbackCaptureTarget): () => void {
    const restorers: (() => void)[] = []
    const restoreAll = (): void => {
      let failure: { readonly error: unknown } | undefined
      for (const undo of restorers) {
        try {
          undo()
        } catch (error) {
          failure ??= { error }
        }
      }
      if (failure) throw failure.error
    }
    try {
      applyPatches(target, restorers)
    } catch (error) {
      try {
        restoreAll()
      } catch {
        // The install's own error is the one the caller sees.
      }
      throw error
    }
    return restoreAll
  }

  return {
    install() {
      const target = resolveTarget()
      if (!target) return NOOP
      // Counted only once patched: an install that throws holds nothing.
      if (holds === 0) restore = patch(target)
      holds += 1
      let released = false
      return () => {
        if (released) return
        released = true
        holds -= 1
        if (holds === 0) {
          const undo = restore
          restore = NOOP
          undo()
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
