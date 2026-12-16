---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides a 32+ character hex run that follows a `\n`, `\t` or `\r` JSON escape. The escape letter is a word character, so the hex pass never matched there, and a run the base64 pass did not judge random-looking (all lowercase hex, say) stayed visible. In JSON the escape letter is kept (`\n[redacted]`). The run's `+` / `-` tail and `=` padding go with it, as the base64 pass took them before. In form-encoded text a literal `+` decodes as a space, which ends the redacted run; where the base64 pass over the encoded text used to hide such a run together with its `+` tail (no encoded `+` or `=` in the run, and not random-looking once decoded), the marker now also takes the `+` and the `[A-Za-z0-9+_-]` characters and up to two `=` right after it. Every other marker keeps the text after it.
