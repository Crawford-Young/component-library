const HTTP_NOT_FOUND = 404
const HTTP_INTERNAL_ERROR = 500
// Statuses whose code and message are safe to show the (admin) caller.
const PUBLIC_STATUSES: ReadonlySet<number> = new Set([400, 429, 502])

/** A failure with the HTTP status the route should answer with. */
export class FeedbackError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'FeedbackError'
    this.status = status
    this.code = code
  }
}

/**
 * Maps any error to a route `Response`: a bare 404 (the route looks absent to non-admins),
 * JSON `{ error, message }` for 400 / 429 / 502, and a message-free JSON 500 otherwise.
 */
export function feedbackErrorResponse(error: unknown): Response {
  if (error instanceof FeedbackError) {
    if (error.status === HTTP_NOT_FOUND) return new Response(null, { status: HTTP_NOT_FOUND })
    if (PUBLIC_STATUSES.has(error.status)) {
      return Response.json({ error: error.code, message: error.message }, { status: error.status })
    }
  }
  return Response.json({ error: 'internal_error' }, { status: HTTP_INTERNAL_ERROR })
}
