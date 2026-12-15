---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` measures each day column's fractional content width from its ResizeObserver (`contentRect`, which Safari 13.1-15.3 also have) for the continuation summary, strip and title floors, instead of the integer `clientWidth`, which rounds up as well as down: the continuation summary's 24px target drew as narrow as 23.78px in the 52-104px columns where its floor sets its width (#476).
