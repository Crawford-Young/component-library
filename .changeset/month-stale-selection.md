---
'@crawfordyoung/ui': patch
---

`MonthCalendarView`: once every selected event has been deleted or replaced, a click opens an event again, a click on an empty day calls `onDayClick`, and the selection toolbar goes away. Before, the empty selection still counted.
