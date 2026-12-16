---
'@crawfordyoung/ui': patch
---

Feedback capture: a credential-named HTML tag's `value` / `content` with no closing quote is now redacted to the end of its line (#487), and a single-quoted value stops at a double quote, so markup inside a JSON string never takes the JSON's closing quote with it. A double-quoted value that starts like JSON after a string's closing quote (`value=","n":1}`) is left as written, so redaction keeps that JSON valid (#492). An XHR `send` now uses up the method and URL of the `open` before it: a request sent after an `open` the capture never saw (a native `open` saved before install) is sent unrecorded instead of under the previous open's method and URL, and a `send` that throws before a request starts keeps the open for the next one (#496).
