---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: an event whose own id contains `:recur:` or `:overflow:` (e.g. `team:recur:planning`) is now an ordinary event. Before, the view took it for one of its own repeat or next-day pieces: it could not be dragged or edited, its `renderEventPopover` content was not shown, and dragging or editing an id with `:recur:` threw. The view now recognises its pieces only by the exact id ending it writes (`:recur:` or `:overflow:` and a date, e.g. `:recur:2026-05-06`). The ids your handlers receive are unchanged (#460).
