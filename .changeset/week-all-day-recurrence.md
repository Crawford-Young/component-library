---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a recurring all-day event (`recurrenceDays`) now shows in the all-day row on every shown day its recurrence covers, expanded the same way as timed recurring events (from the series start, each occurrence keeping its day span), instead of only on its own dates. As with a timed series, an all-day event whose `recurrenceDays` leave out its own weekday is no longer drawn on its own date. Such a series with no occurrence in the shown days no longer keeps an empty all-day row open.
