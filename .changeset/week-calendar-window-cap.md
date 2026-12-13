---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: the hour window is capped at midnight whatever its source (`hourStart` / `hourCount`, the `dayWindows` union, or the sleep window): its start at 23 and its count at `24 - start`. A move dragged to the bottom of a `hourStart={20} hourCount={8}` grid, or of a `dayWindows` union whose `sleep` passes 24, no longer emits a `NaN` ISO string.
