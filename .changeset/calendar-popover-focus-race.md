---
'@crawfordyoung/ui': patch
---

`CalendarEventChip` and the continuation list: closing a popover no longer takes focus back to its chip when focus has already moved on by the time the hand-back runs. A press on another chip right after closing one (an automated test, or a very quick hand) used to open that chip's popover and then lose it, because the late hand-back focused the first chip, outside the new popover, which closed it (#463).
