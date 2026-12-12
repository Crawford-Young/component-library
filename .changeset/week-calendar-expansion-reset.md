---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a day-header expansion now clears when `expandedDate` changes or the visible range changes through props (`date`, `dayCount`, `weekAlign`), so the app's `expandedDate` is never contradicted by a stale header click.
