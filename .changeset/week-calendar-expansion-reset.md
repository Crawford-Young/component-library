---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a day-header expansion now clears when `expandedDate`, `dayCount` or `weekAlign` change, or `date` moves the visible range, so the app's `expandedDate` is never contradicted by a stale header click.
