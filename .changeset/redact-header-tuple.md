---
'@crawfordyoung/ui': patch
---

Feedback redaction now hides the value of a credential header written as a `[name, value]` tuple (fetch's array form of `headers`, e.g. `[["x-api-key","…"]]`), double- or single-quoted, at any JSON escape level.
