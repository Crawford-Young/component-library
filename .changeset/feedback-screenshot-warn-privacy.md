---
'@crawfordyoung/ui': patch
---

`FeedbackWidget`: while `captureFeedbackScreenshot` runs, the feedback console capture leaves out html-to-image's own fetched-resource warns (`Resource "<url>" not found`, `Failed to fetch resource: <url>`), so a URL the screenshot library fetched never reaches a report. The browser console still shows them; every other console line is captured as before.
