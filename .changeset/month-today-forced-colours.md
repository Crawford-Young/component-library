---
'@crawfordyoung/ui': patch
---

`MonthCalendarView`: under forced colours, where the `bg-primary` disc is dropped, today's day number keeps a visible marker: a 2px `CanvasText` border, with the focus outline moved to just outside it so focus still reads against the marker. Normal mode is unchanged (the border is forced-colours only, so #301's inset focus bands stay on the disc's edge).
