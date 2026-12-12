---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` capture: while a screenshot renders, html-to-image's own resource and stylesheet fetches and its stylesheet `console.error` lines (which name the URLs it fetched or read) are left out of the network and console buffers, as are fetch error warns that name a URL. The app's own requests and console lines during the capture are still recorded (#328).
