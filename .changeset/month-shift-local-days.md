---
'@crawfordyoung/ui': patch
---

`MonthCalendarView` selection moves by whole days keep each event's intended local wall clock across a skipped midnight, as `WeekCalendarView` does: offset-less text keeps its written time, `Z`/offset instants keep the time they are drawn at, and an all-day instant at its local day start moves to the target day's start.
