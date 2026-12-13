---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` gains `onExpandedDayChange(date: Date | null)`: it reports the day-header expansion (a header click or clear, a nav select, and every reset: prev / next / today / swipe, or `expandedDate`, `dayCount`, `weekAlign` or `date` moving the range). It never fires on the initial render, on a repeat of the same value, or for a parent-driven `expandedDate` alone.
