---
'@crawfordyoung/ui': patch
---

`CalendarEventChip` keeps a 1px `CanvasText` edge in forced colours, so a narrow chip or a multi-day continuation strip whose text is clipped stays visible against the Canvas fill. The edge is drawn on a pseudo-element, so every chip lays out as in normal colours, and `WeekCalendarView` overlay chips drop their extra outline there, so keyboard focus stays heavier than rest. Normal colours are unchanged.
