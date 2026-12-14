---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a multi-day timed event's middle day no longer grows the hour window to the whole day (#424). A view showing only middle days keeps `hourStart` / `hourCount`, and the continuation strip is drawn cut square to the grid's window, as `fixedWindow` cuts. First and last pieces still grow the window.
