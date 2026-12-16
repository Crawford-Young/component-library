---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides a 32+ character hex run that follows a `\n`, `\t` or `\r` JSON escape (the escape letter is a word character, so the run had no boundary and stayed visible). The escape is kept in JSON and the run's `+` / `-` tail and `=` padding go with it, as the base64 pass took them before.
