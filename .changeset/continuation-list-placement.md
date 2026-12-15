---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a selected "N events continue" strip that reaches the end of its scroll frame keeps the bottom side of its selection ring (#448). On a phone the continuation list opens where it shows every listed event whole: below or above the strip only where that side holds the whole list, else over the strip's visible part (#449). A strip or chip that a consumer's own scroll frame clips gets its popover next to the part the frame shows, not over the frame's surroundings (#447).
