---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` opens the report dialog first and captures the screenshot into it ("Capturing screenshot…" status), so a dense page no longer holds the dialog back. Send needs no screenshot: a report sent before the capture settles goes without one, and a capture that settles after the dialog closed is ignored. The page is still cloned on the main thread, so on a dense page the dialog can stop responding until the clone finishes. The capture filter also leaves the dialog backdrop out of the shot. The default capture now renders `document.body` and undoes the open dialog's scroll lock on the clone only, so the shot is not cut off on a `html, body { height: 100% }` page and the live page never shifts.
