---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` keys each drawn piece by its source as well as its id, so a consumer event whose id equals one the view generates (`x:overflow:2026-05-04` beside a multi-day `x`) no longer duplicates React keys, and hover-shrink shrinks only the hovered chip.
