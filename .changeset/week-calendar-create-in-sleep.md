---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a drag- or tap-create that starts inside sleep hours (outside a `dayWindows` wake..sleep window, or outside `sleepEnd`..`sleepStart`) now opens the create form like anywhere else instead of being silently dropped. The sleep band is still drawn and chips in it are unchanged.
