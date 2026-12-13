---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a resize no longer emits an inverted event. The end edge stops one slot after the start and the start edge one slot before the end, and the ghost follows the clamp.
