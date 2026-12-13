---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a resize to the end of the day, or a create drag to the bottom slot, emits the next day at `T00:00:00` instead of `T24:00:00`, matching a move to the same instant. An event ending at midnight of a later day now reaches the bottom of the grid in the resize and recurrence ghosts, and its end-handle drag starts there, instead of reading its end as slot 0. A controlled `createRequest` from midnight to the next midnight now opens as a 24-hour event instead of a zero-length one.
