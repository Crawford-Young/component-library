---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: in controlled mode (a `date` prop) the Day/Month/Year select widens its column only once `date` arrives at the chosen day, so a parent that ignores or rejects `onDateChange` leaves the grid plain.
