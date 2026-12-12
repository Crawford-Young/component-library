---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` `expandedDate?: string` (`YYYY-MM-DD`, matched on each column's local day): at `dayCount` 7 and 3 that day's column is about twice as wide as the others, which shrink equally, and no column goes below 40px (on a narrow grid the others hold at 40px and the widened one takes the rest). The day headers, all-day row and hour grid share the widths, and chips, overlap layout and pointer hit-testing follow the real column boxes. Absent, out of range or at another `dayCount`, the output is unchanged. A clicked day header's own expansion still wins while it is open.
