---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: the middle day of a timed event spanning more than two days is now a strip down the left quarter of its day column instead of a chip covering the whole column, so you can still drag-create (or touch hold-create) events, clear a selection and swipe on that day. The day's own events lay out in the other three quarters, beside the strip. The strip shows no time; its name and popover say "continues all day" instead of "12:00–12:00 AM". The first and last days of the event are unchanged.
