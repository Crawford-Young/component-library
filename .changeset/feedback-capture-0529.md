---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` capture: releasing it removes the `loadstart` / `readystatechange` watchers of XHRs opened but never sent, so nothing is left on them (#505). On an engine without `WeakRef` they stay, as before.
