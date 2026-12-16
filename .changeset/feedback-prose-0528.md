---
'@crawfordyoung/ui': patch
---

Feedback capture: the `name: value` prose redaction no longer breaks JSON. Where the text it gets (after the earlier redaction passes) parses as JSON as a whole and its prose reading would leave invalid JSON, every JSON string or scalar that reading touched, keys included, is replaced whole as `"[redacted]"`, and a credential's JSON value after a credential word or prose-only key (`{"basid": [1]}`) is replaced whole the same way, so the JSON stays valid and hides at least what the prose reading hid. Everywhere else the output is unchanged; because the earlier passes can turn captured text that isn't JSON into JSON, this also covers some such text (#499).
