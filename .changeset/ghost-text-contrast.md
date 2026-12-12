---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` drag ghost: the label and frame no longer use opacity, so the ghost text keeps its full contrast (the dimmed ghost measured 2.2:1 on named colours, 4.2:1 on a light custom colour). The dashed border now uses the foreground colour so the preview still reads as a ghost.
