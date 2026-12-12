---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` `weekAlign?: 'sunday' | 'date'` (default `'sunday'`, unchanged). With `'date'` a 7-day view starts on the anchor date itself instead of its Sunday (a Saturday anchor shows Sat..Fri): the nav bar steps 7 days, swipe stays off, and `dayWindows`, the today marker and recurrence days follow each column's real weekday. `onWeekChange` still emits the Sunday of the first displayed day. `CalendarNavBar` takes the same `weekAlign`: with `'date'` at 7 days, Today is disabled only when `currentDate` is today.
