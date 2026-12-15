---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` measures each day column's fractional content width from its ResizeObserver for the continuation summary, strip and title floors, instead of the integer `clientWidth`, which rounds up as well as down: the continuation summary's 24px target drew as narrow as 23.78px in 52-62px columns (#476).
