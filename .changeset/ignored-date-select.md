---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: in controlled mode (a `date` prop) the Day/Month/Year select widens its column only once `date` arrives at the chosen day, so a parent that ignores or rejects `onDateChange` leaves the grid plain. The echo contract: `date` arriving as the selected local day, or as the first day of the range that holds it (in a Sunday-first 7-day week, its Sunday: the `onWeekChange` value), widens; any other date, including a UTC-midnight round trip in negative-offset zones, does not, and neither does a select that leaves `date` unchanged.
