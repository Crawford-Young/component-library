---
'@crawfordyoung/ui': minor
---

- `ChatPanel` with `role="dialog"` or `role="alertdialog"` renders a `div`, since an `aside` may not take those roles. Keep `role` fixed while the panel is mounted: switching element remounts its children.
- `DialogFooter` and `SheetFooter` put 8px between stacked buttons on phones. `AlertDialogFooter` does the same, and `AlertDialogCancel` no longer carries its own top margin, so one used outside `AlertDialogFooter` needs its own spacing on phones.
- `DatePicker` and `DateRangePicker` open on the month of the selected date (a range's start), not today's month, and take a new `defaultMonth` prop that wins over it.
- `CalendarEventChip` and `WeekCalendarView` take `lockedLabel` (default `locked`), the word a locked event's accessible name carries.
- `SidebarItem` and the sidebar's collapse button change colour at once, so text stays readable while the state changes.
- The `DatePicker` and `DateRangePicker` calendar popups have accessible names, "Choose a date" and "Choose a date range".
