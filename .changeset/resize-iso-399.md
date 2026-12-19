---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` resize writes the moved edge as a `toISOString()` instant (`...Z`) instead of offset-less local text (#399), matching the Time semantics invariant and the untouched edge's stored form. A consumer comparing the committed `start` / `end` as strings should compare `new Date(x).getTime()`.
