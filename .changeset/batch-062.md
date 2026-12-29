---
'@crawfordyoung/ui': minor
---

- `ChatPanel` with `role="dialog"` or `role="alertdialog"` renders a `div`, since an `aside` may not take those roles.
- `DialogFooter` and `SheetFooter` put 8px between stacked buttons on phones. `AlertDialogFooter` does the same, and `AlertDialogCancel` no longer carries its own top margin.
- `DatePicker` and `DateRangePicker` open on the month of the selected date (a range's start), not today's month, and take a new `defaultMonth` prop that wins over it.
- `CalendarEventChip` and `WeekCalendarView` take `lockedLabel` (default `locked`), the word a locked event's accessible name ends with.
- `SidebarItem` and the sidebar's collapse button change colour at once, so text stays readable while the state changes.
