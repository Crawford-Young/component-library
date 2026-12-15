// Wire types shared by the FeedbackWidget (client) and `@crawfordyoung/ui/feedback-server`.
// Type-only on purpose: the server entry imports this file with `import type`, so nothing here
// may become runtime code.

/** One fetch/XHR call. Headers and request bodies are never recorded. */
export interface FeedbackNetworkEntry {
  /** Upper-case HTTP method; `?` when the app passed a non-string one (never stringified). */
  readonly method: string
  /** Path plus redacted query string; origin and hash are dropped. */
  readonly path: string
  /** HTTP status, or `null` when the request failed without a response. */
  readonly status: number | null
  readonly durationMs: number
  /** ISO time the request started. */
  readonly startedAt: string
  /** Truncated, secret-scrubbed response body (or failure message); only for errors. */
  readonly errorBody?: string
}

export interface FeedbackConsoleEntry {
  readonly level: 'error' | 'warn'
  /** Truncated, secret-scrubbed message. */
  readonly message: string
  /** ISO time of the call. */
  readonly at: string
}

export interface FeedbackViewport {
  readonly width: number
  readonly height: number
  readonly devicePixelRatio: number
}

export interface FeedbackContext {
  /** Current path plus redacted query string. */
  readonly route: string
  readonly viewport: FeedbackViewport
  readonly userAgent: string
  /** Build/commit identifier the app passes in, `null` when it has none. */
  readonly buildSha: string | null
  readonly network: readonly FeedbackNetworkEntry[]
  readonly console: readonly FeedbackConsoleEntry[]
}

/** What `FeedbackWidget` hands to `onSubmit`, and what the server helper files as an issue. */
export interface FeedbackReport {
  readonly title: string
  readonly description: string
  readonly expectedVsActual?: string
  /** PNG data URL (`data:image/png;base64,…`); absent when the owner dropped it. */
  readonly screenshot?: string
  readonly context: FeedbackContext
}
