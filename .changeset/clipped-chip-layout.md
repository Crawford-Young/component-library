---
'@crawfordyoung/ui': patch
---

`CalendarEventChip` drawn clipped by `WeekCalendarView` `fixedWindow` now picks its one-line or tall layout from the span drawn, not the event's full duration, so a long event clipped to a sliver no longer loses its second line to `overflow-hidden`. Unclipped chips are unchanged.
