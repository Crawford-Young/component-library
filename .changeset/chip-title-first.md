---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: a one-line (under 30 minutes) chip gives its title the room first. The start time joins the line only where the whole title fits beside it; otherwise it wraps out of view (it stays in the accessible name and the popover) and the title, alone on its line, ellipsizes only if it still doesn't fit. Short chips no longer read "N… 10:00". Tall chips are unchanged.
