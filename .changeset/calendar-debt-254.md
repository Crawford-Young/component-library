---
'@crawfordyoung/ui': patch
---

Calendar follow-ups (#254): a single `WeekCalendarView` `onEventMove` now reports `start` / `end` as `toISOString()` instants, like a group move (it used to emit offset-less local text). Enter or Space on a `CalendarEventChip` fires `onClick` once, not twice. A mouse chip drag released outside the grid is cancelled, whether or not it had started moving (it used to stay live, so the next click on the grid committed the move). A `pointercancel` from another finger no longer drops the active touch gesture, and a cancel while idle no longer re-renders. Escape clears the selection (and cancels a drag) only when it comes from inside the calendar (or nothing is focused). A throwing or rejecting `confirmLockedChange` still counts as a refusal and is now also rethrown asynchronously so error reporting sees it.
