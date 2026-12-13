---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: moving a chip so its start would land above 00:00 no longer emits an invalid `NaN` event. The start clamps at 00:00 of the target day, the duration is kept, and the move ghost shows the clamped position.
