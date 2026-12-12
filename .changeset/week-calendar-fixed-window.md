---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` `fixedWindow` (#338): holds the grid to exactly `hourStart`..`hourStart + hourCount` (or the `dayWindows` union). Timed events no longer grow it; an event crossing an edge is drawn clipped, its cut edge square and without a resize strip, and stays clickable and draggable (its drag ghost is clipped too); one wholly outside is not drawn. Overlap is laid out on the clipped spans. Default `false` renders exactly as before.
