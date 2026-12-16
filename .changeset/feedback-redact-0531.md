---
'@crawfordyoung/ui': patch
---

Feedback capture: two more redaction misses in JSON escapes are fixed. In a JSON document a credential header name followed by a written `\t` escape (up to 8, mixed with spaces and tabs) before its `:` / `=` is redacted like any other header line, so `{"a":"Cookie\t: Basic S"}` becomes `{"a":"Cookie: [redacted]"}` and stays valid JSON (#526). A hex run of 32 or more digits right after a `\n`, `\t` or `\r` escape is redacted, keeping the escape in JSON (`\n[redacted]`), together with any `+` / `-` base64 tail that follows it (#527). Text that is not one JSON document reads as before, and nothing hidden before is shown.
