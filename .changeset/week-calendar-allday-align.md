---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: the default and header-click column templates use `minmax(0, 1fr)` / `minmax(0, 3fr)` tracks, so a long `truncate` all-day title no longer widens its column in the all-day row and misaligns it with the header and hour grid at narrow widths.
