---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: `hourStart` / `hourCount` are capped so the window never passes midnight (`hourStart` at 23, `hourCount` at `24 - hourStart`). A move dragged to the bottom of a `hourStart={20} hourCount={8}` grid no longer emits a `NaN` ISO string.
