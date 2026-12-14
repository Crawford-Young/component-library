---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` resize ghost now draws exactly the start and end a release would commit (fractional slots read off the local wall clock of the committed instants, so DST days match too): a sub-slot event, the #388 end-15min clamp and an unmoved press no longer show a ghost that differs from the result.
