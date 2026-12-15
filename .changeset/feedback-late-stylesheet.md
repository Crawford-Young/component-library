---
'@crawfordyoung/ui': patch
---

Feedback capture: a cross-origin stylesheet or `@import` that loads after a screenshot has started (while html-to-image is being imported or cloning the page) now stays out of the network buffer too. The screenshot's stylesheet URLs are read when html-to-image fetches them, not when the capture starts, so such a sheet's private URL is no longer recorded in the report (#334).
