---
'@crawfordyoung/ui': patch
---

Feedback capture: two redaction passes no longer turn valid JSON into invalid JSON. A credential JSON key ending in an escaped backslash (`{"password\\":"x"}`) now gets `"[redacted]"` instead of a value with stray backslashes (#509). In text that parses as JSON, a long hex or random-looking run right after an odd run of backslashes keeps a `\n`, `\t`, `\r`, `\b` or `\f` escape before it (`"\n[redacted]"`); every other backslash run right before such a run, even runs included, is removed with it, so no escape is left dangling (#514). Outside JSON a backslash is literal, so the backslashes and the letter after them are removed with the run, as that letter starts the secret. Which runs are redacted is unchanged; removing the backslashes before them hides more than before, never less.
