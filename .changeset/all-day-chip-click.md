---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` all-day chips call `onEventClick` (#646): with the handler they render as buttons (click, Enter or Space; focus ring; named by the title) and pass the same `(event, info)` as timed chips. Without it they stay inert labels.
