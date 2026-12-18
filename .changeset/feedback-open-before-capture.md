---
'@crawfordyoung/ui': patch
---

`FeedbackWidget` opens the report dialog first and captures the screenshot into it ("Capturing screenshot…" status), so a dense page no longer holds the dialog back; Send works while the capture is pending, and a capture that settles after the dialog closed is ignored. The capture filter also leaves the dialog backdrop out of the shot.
