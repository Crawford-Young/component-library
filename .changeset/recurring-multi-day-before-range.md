---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a recurring multi-day instance that starts before the shown range now draws its continuation on the shown days it covers (a weekly Fri 20:00 to Mon 08:00 series shows Sunday and Monday morning in the following week). The look-back is the instance's own day span, an instance before the series start still draws nothing, and the continuation stays read-only and selects the base event.
