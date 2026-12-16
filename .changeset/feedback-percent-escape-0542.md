---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction no longer leaves a bare `%` when a hidden hex or base64 run starts inside a `%XX` escape (`%5Cn<hex>` in URL-encoded nested JSON gave `%[redacted]`, which `decodeURIComponent` rejects). The marker now replaces the escape's `%`, the `%5C` (encoded backslash) run right before it, and any literal backslash run before that, so the text decodes (a UTF-8 lead byte before the escape, as in `%C3%A9<run>`, is still left behind, #546). A run that starts in a `%22` still takes that JSON quote with it, as main already did. Only a `%` followed by two hex digits counts; text without such an escape redacts exactly as before.
