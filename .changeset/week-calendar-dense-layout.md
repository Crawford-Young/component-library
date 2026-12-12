---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` stays readable when packed (#268). A long event keeps its full width; an event starting inside it is drawn on top, nested in the topmost event it overlaps and indented by a third of that event's width (so it never covers its title), and only events starting within 30 minutes of each other share columns. Chips are at least 15 minutes tall. `CalendarEventChip`: events under 30 minutes render on one line (title and start time), every grid chip shows its start time, titles sit at the top, and the complete and lock buttons reveal on hover or focus (a fixed event's lock shows at rest; on touch, a selected chip shows them as 44px targets).
