---
'@crawfordyoung/ui': patch
---

`CalendarEventChip` keeps a 1px `CanvasText` border in forced colours, so a narrow chip or a multi-day continuation strip whose text is clipped stays visible against the Canvas fill. Normal colours and the chip's box are unchanged.
