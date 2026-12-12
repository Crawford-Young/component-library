---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a day-header expansion now clears when `expandedDate`, `date`, `dayCount` or `weekAlign` change through props, so the app's `expandedDate` is never contradicted by a stale header click.
