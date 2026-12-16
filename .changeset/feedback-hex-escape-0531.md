---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides a 32+ character hex run that follows a `\n`, `\t` or `\r` JSON escape. The escape letter is a word character, so the hex pass never matched there, and a run the base64 pass did not judge random-looking (all lowercase hex, say) stayed visible. In JSON the escape letter is kept (`\n[redacted]`). The run's `+` / `-` tail and `=` padding go with it, as the base64 pass took them before. In form-encoded text a literal `+` decodes as a space, which used to end the redacted run; a redaction there now also takes the `+` tail after it, as far as the base64 pass over the encoded text reaches, so no part of the tail is left beside the marker.
