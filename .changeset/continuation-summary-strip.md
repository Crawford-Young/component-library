---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a day column with four or more multi-day middle days (#381) draws one "N events continue" strip in the strip lane instead of a strip each (#430). It opens a list of the events as chips, each opening its usual popover; Escape returns focus to each opener. The strip takes the quarter a lone strip gets, grown to a 24px target up to half the column, and keeps the chip's forced-colours edge and focus bands.
