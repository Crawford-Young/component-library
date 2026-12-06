---
'@crawfordyoung/ui': minor
---

Calendar views for Day / 4-day / Week / Month (company-ops#33). `WeekCalendarView` gains `dayCount` (1–7), a controlled `date` + `onDateChange`, `hideNav`, touch `swipeNavigation`, and Ctrl/Cmd multi-select (`selectedEventIds`, `onSelectedEventIdsChange`, `selectionToolbar`; dragging a selected event moves them all). New `MonthCalendarView` (event pills, "+N more" popover, `onDayClick`), `MiniMonth`, and `CalendarViewSwitcher`. `CalendarNavBar` takes `stepDays`; `CalendarEventChip` takes `selected` and `onSelectToggle`; `useEventSelection` is exported. Both views take an opt-in `confirmLockedChange(ctx: LockedChangeContext)` (sync or async) that a move, resize, edit or delete touching locked events must pass; without it locked events are skipped by selection actions and group drags (`moveByDays` included), and `CalendarEventChip` gains `allowLockedDrag`. Drag-to-create on empty cells: a plain drag creates one day, Shift+drag creates across many.
