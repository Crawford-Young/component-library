---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: fix the 0.47.2 narrow-chip regression (#297). A chip in a `WeekCalendarView` shows its title wherever a first letter and an ellipsis fit, so ~27px phone overlays show "W…" again instead of a blank colour block: under 2em of content box the trigger reaches 1px into each side padding, still clear of the focus ring. A locked chip's resting lock gives way to the title where the title fits but not beside the lock (it stays in the popover and ", locked" stays in the name), so a 41px locked chip shows its title. Only a chip too narrow for a letter and an ellipsis is a colour block. The thresholds are in em, so they follow a consumer `className` that changes the chip's text size, and a title starting with an emoji claims room for the emoji and an ellipsis (2.4em) instead of showing a lone ellipsis.
