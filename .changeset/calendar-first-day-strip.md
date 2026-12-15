---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: the first day of a multi-day timed event that starts at 00:00, and any timed event running 00:00 to 24:00, now draws as the "continues all day" strip down the left of the day column, as its middle days do, instead of filling the column and blocking a drag-create there. Its popover says "Continues all day" with the whole event's range, and since it is the event itself it still edits, deletes and moves it. Like a middle day, it no longer stretches the hour window to midnight (#425).
