---
'@crawfordyoung/ui': patch
---

`FeedbackWidget`: while `captureFeedbackScreenshot` runs, the feedback console capture leaves out html-to-image's own fetched-resource warns (`Resource "<url>" not found`, `Failed to fetch resource: <url>`), so a URL the screenshot library fetched never reaches a report. The browser console still shows them. Only one-string warns in exactly those two shapes are left out, and only during the screenshot (an app's own warn in the same shape then is dropped from the report too); every other console line is captured as before.
