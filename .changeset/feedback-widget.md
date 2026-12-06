---
'@crawfordyoung/ui': minor
---

Add `FeedbackWidget` (owner-only Report button: screenshot via `html-to-image`, redacted fetch/XHR and console capture, title / description / expected-vs-actual form) and the server-only `@crawfordyoung/ui/feedback-server` entry: `createFeedbackHandler` files a GitHub issue through a GitHub App (RS256 JWT via `node:crypto`, cached installation token), commits the screenshot to a `feedback-assets` branch, and takes the admin check, rate limit and validation from an app adapter. `feedbackConfigFromEnv`, `isAdminEmail` and `feedbackErrorResponse` cover the `FEEDBACK_*` env contract and route responses. `html-to-image` is a regular dependency, loaded lazily on first capture.
