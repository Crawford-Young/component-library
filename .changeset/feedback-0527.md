---
'@crawfordyoung/ui': patch
---

Feedback capture: a credential-named HTML tag with any double-quoted attribute that holds more than what can sit between two JSON strings (`<input class="field" name='password' value=",secret">`) has its `value` / `content` redacted whole again (#501). An XHR `open` is no longer recorded for a later patched `send` once a native `send` or a native re-open the capture never saw used it (seen through `loadstart` / `readystatechange`), nor for a send through a patch kept past release; an XHR that refuses event listeners is sent unrecorded instead of the patched `send` throwing (#500).
