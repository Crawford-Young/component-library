---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a day-header expansion now clears when `expandedDate` changes or the visible range moves through props (`date`, `dayCount`), so the app's `expandedDate` is never contradicted by a stale header click.
