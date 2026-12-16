---
'@crawfordyoung/ui': patch
---

Feedback redaction: a credential-named HTML input or meta tag logged inside a JSON string (`<input name=\"password\" value=\"S\">`, at any escape level) now has its value redacted, and the JSON around it still parses (#480).
