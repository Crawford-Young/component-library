---
'@crawfordyoung/ui': patch
---

- `WeekCalendarView`: on touch, hold an event then drag to move it, or hold an edge then drag to
  resize it; a swipe that starts on an event or its edge scrolls. A short event moves from anywhere
  on it, and the hold shows the drag ghost. A second finger landing on the calendar cancels the
  drag and saves nothing; so does a change of the days shown mid-drag, for a mouse or pen too.
- `WeekCalendarView`: touch drag-create now works on the 7-day week, after a short hold.
- `WeekCalendarView`: a swipe may start on an event.
- `WeekCalendarView`: the selection clears when a tap or create ends, not at the press, so the grid
  no longer jumps mid-drag, and a scroll or swipe keeps it.
- `WeekCalendarView`: a create across the spring-forward hour keeps its dragged length.
- `CalendarEventChip`: a long press tolerates 8px of finger wobble, and on an event that can be
  moved or resized it selects on release, so a drag after any hold stays a drag.
- `WeekCalendarView`: the create popover stays on a narrow screen at large text sizes.
- `WeekCalendarView`: with `onEventCreate`, a keyboard user can create an event from a "New event"
  control that shows on keyboard focus.
- `WeekCalendarView`: after a keyboard delete, focus goes to a neighbouring event, else the day
  header.
- `CalendarEventChip`: Edit focuses the title field and Cancel focuses Edit.
- `WeekCalendarView`: today is marked as the current date, also in forced colours.
- `WeekCalendarView`: sleep shading is drawn under events, so their text stays readable.
- `WeekCalendarView`: in the create popover the end now follows the start, so changing the start
  keeps the event's length. Changing the end alone still sets the length.
