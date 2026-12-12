---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: the after-midnight continuation chip of an overnight event no longer uses `opacity-70`, which dropped its white text to about 3.1:1 (axe color-contrast failed in both themes). Its 12:00 AM time line already shows the continuation.
