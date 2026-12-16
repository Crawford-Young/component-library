---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction's final escaped-hex pass now also hides a 32+ hex run right after a `\uXXXX` escape (`\u0020[redacted]`; an escape that decodes to a word character goes with the run) and one JSON level down, where `JSON.stringify` writes the escape as `\\n` inside a string opened by an escaped quote. A literal backslash in a top-level string (`C:\\n…`, a Windows path) is kept. JSON stays valid at both levels.
