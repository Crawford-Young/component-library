---
'@crawfordyoung/ui': patch
---

Feedback redaction: a credential-named HTML input or meta tag logged inside a JSON string (`<input name=\"password\" value=\"S\">`, at any escape level) now has its value redacted, and the JSON around it still parses, also when the markup was cut off inside the value: the redaction stops before the JSON string's own closing quote (#480).

Feedback capture: an XHR re-opened while its request is still in flight no longer leaves the old request's `loadend` listener attached, which made the next request's status overwrite the old entry. The cancelled request is recorded as a network error (status `null`), the way an `abort()` is, since native `open()` ends it without a `loadend`; a request that had already finished when a load listener re-opened its XHR keeps its own status. Only a `loadend` at `DONE` settles a request, so the stale `loadend` Chromium fires after a re-send from `onload` (at `OPENED`, status 0) no longer records the retry as a network error and drops its real status (#482).

Feedback redaction: URL-encoded JSON is redacted when its run holds a byte that does not decode as UTF-8 (a stray `%FF`, or an `escape()` latin-1 byte such as `%E9`), and when it is `encodeURI` output, whose raw `:` and `,` used to split it. Only the redacted values are rewritten; every other character of the run is kept exactly as written, raw or encoded, so an encoded `&`, `=`, `#`, `;`, `'` or `/` never turns into a delimiter and a credential holding one is still redacted whole (#483).
