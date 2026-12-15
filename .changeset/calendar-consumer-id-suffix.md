---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: every event you pass is now its own event, whatever its id says. Before, an id holding `:recur:` or `:overflow:` (e.g. `team:recur:planning`, `conf:overflow:2026-05-01`, `team:recur:2026-05-04`) could be taken for one of the view's own repeat or next-day pieces: it could not be dragged or edited, its `renderEventPopover` content was not shown, dragging or editing it could throw, a continuation's popover could show another event's range, and beside a repeating `team` the id `team:recur:2026-05-04` was selected, moved and deleted as the whole `team` series. The view now knows its pieces by the objects it draws for each event, never by reading an id, so drag, edit, delete, selection and the popover all act on the event you passed. The ids your handlers receive are unchanged (#460).
