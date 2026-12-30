---
'@crawfordyoung/ui': patch
---

- `WeekCalendarView`: on touch, hold an event then drag to move it; drag an edge to resize it.
- `WeekCalendarView`: touch drag-create now works on the 7-day week, after a short hold.
- `WeekCalendarView`: a swipe may start on an event.
- `WeekCalendarView`: the selection clears when a tap or create ends, not at the press, so the grid
  no longer jumps mid-drag, and a scroll or swipe keeps it.
- `WeekCalendarView`: a create across the spring-forward hour keeps its dragged length.
- `CalendarEventChip`: a long press tolerates 8px of finger wobble.
