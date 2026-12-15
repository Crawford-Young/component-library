---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: an event whose own id contains `:recur:` or `:overflow:` (e.g. `team:recur:planning`) is now an ordinary event. Before, the view took it for one of its own repeat or next-day pieces: it could not be dragged or edited, its `renderEventPopover` content was not shown, and dragging or editing an id with `:recur:` threw. The view now recognises its pieces only by the exact id ending it writes (`:recur:` or `:overflow:` and a date, e.g. `:recur:2026-05-06`). An id that does end that way (e.g. `team:recur:2026-05-04`) but has no event under the rest of it (`team`) is treated as its own event too, so dragging, editing or deleting it no longer throws. Likewise an id like `team:recur:2026-05-04` beside a `team` event that does not repeat (no `recurrenceDays`) is its own event, not an instance of `team`. The ids your handlers receive are unchanged (#460).
