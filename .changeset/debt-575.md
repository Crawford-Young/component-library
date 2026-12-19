---
'@crawfordyoung/ui': minor
---

`AppShellProps` is now exported from the barrel. `ChatFab` `bottomOffset` sets `bottom` through a class instead of inline style, so a responsive `className` such as `md:bottom-6` undoes the lift from `md` up (for a `BottomNav`); a non-responsive `bottom-*` or `inset-*` in `className` now replaces the lift. `WeekCalendarView` chips no longer show the grab cursor on a view with `onEventEdit` but no `onEventMove` (new `CalendarEventChip` `grabCursor` prop, default `true`).
