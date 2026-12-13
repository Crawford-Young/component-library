---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a resize to the end of the day emits the next day at `T00:00:00` instead of `T24:00:00`, matching a move to the same instant, and the resize-start and recurrence ghosts of an event ending at midnight now reach the bottom of the grid instead of reading its end as slot 0.
