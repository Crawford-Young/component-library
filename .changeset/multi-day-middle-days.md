---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a timed event spanning more than two days now draws a full-day continuation chip on each middle day (midnight to midnight, read-only like the end-day continuation), so a Mon 20:00 to Wed 08:00 event shows on Tuesday. Under `fixedWindow` that middle-day part is drawn through the window with both edges cut. Days are stepped on the local calendar, so a DST day is still one continuation.
