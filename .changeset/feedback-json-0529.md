---
'@crawfordyoung/ui': patch
---

Feedback capture: two redaction passes no longer turn valid JSON into invalid JSON. A credential JSON key ending in an escaped backslash (`{"password\\":"x"}`) now gets `"[redacted]"` instead of a value with stray backslashes (#509). A long hex or random-looking run right after a backslash keeps a `\n`, `\t`, `\r`, `\b` or `\f` escape before it (`"\n[redacted]"`); any other backslashes right before such a run are removed with it, so no escape is left dangling (#514). What is redacted is unchanged.
