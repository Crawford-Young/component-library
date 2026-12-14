---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a day column with four or more multi-day middle days (#381) draws one "N events continue" strip in the strip lane instead of a strip each (#430). It opens a list of the events as chips, by each event's start then title, each opening its usual popover; Escape returns focus to each opener. The list opens beside the strip where either side has room for it, else below it, as the chip popover does (#206), so it stays inside a phone viewport. The strip takes the quarter a lone strip gets, grown to a 24px target up to half the column, draws a 1px `--muted-foreground` edge (3:1 or more on the grid in both themes), shows the chip's selection ring while any listed event is selected (", N selected" in its name; a Highlight outline in forced colours), and keeps the chip's forced-colours edge and focus bands.
