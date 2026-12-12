---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` stays readable when packed (#268). A long event keeps its full width; an event starting inside it is drawn on top in the widest free slot, so it never covers the left third of an event it overlaps (where its title starts), and only events starting within 30 minutes of each other share columns. Chips are at least 15 minutes tall. `CalendarEventChip`: events under 30 minutes render on one line (title and start time), every grid chip shows its start time, titles sit at the top, and the complete and lock buttons reveal on hover or focus (a fixed event's lock shows at rest). Touch reaches complete and lock through the popover's 44px buttons, and the hover / focus title reserve is scoped `pointer:fine`.
