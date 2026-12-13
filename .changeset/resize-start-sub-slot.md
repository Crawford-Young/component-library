---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a resize-start drag that moves holds the start at most 15 minutes before the event's real end, mirroring the end edge, instead of the start of the slot before the end's slot. A 10:00-10:10 event dragged and brought back now commits 09:55-10:10 (was 09:45-10:10), and a start dragged past a 10:25 end stops at 10:10 (was 10:00). Slot-aligned ends are unchanged (an 11:00 end still stops the start at 10:45), and the start never goes above the column day's 00:00.
