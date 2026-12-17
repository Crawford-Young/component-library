---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` chips no longer advertise drags nothing handles: the grab cursor shows only when `onEventMove` (or `onEventEdit`, for shift+drag recurrence select) is wired, and the resize strips render only when `onEventResize` is wired. `CalendarEventChip` renders its `data-resize` strips only when `onResizeStart` is given.
