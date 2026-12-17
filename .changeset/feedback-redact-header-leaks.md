---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` redaction hides credential headers it used to leave visible: a header right after a one-letter JSON escape (`{"a":"x\nCookie: Basic …"}`, #529), a header whose space before the separator is a JSON escape (`\t`, `\u0009`, `\u0020`: #526, #532), and the value of a key holding a header that runs onto later lines, outside JSON (#530) and in a JSON document (#531), where the value becomes `"[redacted]"` and the document stays valid.
