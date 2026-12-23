---
'@crawfordyoung/ui': minor
---

`TaskTimeFields` has a new `invalidField` prop (`'start'` or `'end'`) that puts `aria-invalid` and
`aria-describedby` on that time input only. Without it both inputs get them, as before. The wrapper
is now a `role="group"` only when you pass `aria-labelledby`, and it no longer carries
`aria-describedby`, so the message is not read twice.
