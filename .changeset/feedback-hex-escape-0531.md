---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides a 32+ character hex run that follows a `\n`, `\t` or `\r` escape, in JSON or plain text (`\n0123…`) and URL-encoded (`%5Cn0123…`, `%5c` too). The escape letter is a word character, so the hex pass never matched there, and an all-lowercase hex run never looked random enough for the base64 pass. A final pass over the finished output replaces only those hex digits and keeps the escape letter (`\n[redacted]`, `%5Cn%5Bredacted%5D`), so JSON stays valid; the backslash counts only after an even run of backslashes, the letter is lowercase only (`C:\data\N…` is left alone) and the run must end at a word boundary. Since it only rewrites hex digits still visible after every other pass, it never shows anything those passes hid. In a captured request URL, a query value holding such a run is hidden whole, as for any other secret in a value.
