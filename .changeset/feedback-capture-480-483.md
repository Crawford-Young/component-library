---
'@crawfordyoung/ui': patch
---

Feedback redaction: a credential-named HTML input or meta tag logged inside a JSON string (`<input name=\"password\" value=\"S\">`, at any escape level) now has its value redacted, and the JSON around it still parses (#480).

Feedback capture: an XHR re-opened while its request is still in flight no longer leaves the old request's `loadend` listener attached, which made the next request's status overwrite the old entry. The cancelled request is recorded as a network error (status `null`), the way an `abort()` is, since native `open()` ends it without a `loadend`; a request that had already finished when a load listener re-opened its XHR keeps its own status (#482).

Feedback redaction: URL-encoded JSON is redacted when its run holds a byte that does not decode as UTF-8 (a stray `%FF`, or an `escape()` latin-1 byte such as `%E9`), which is kept as written, and when it is `encodeURI` output, whose raw `:` and `,` used to split it; reserved characters the text wrote raw stay raw (#483).
