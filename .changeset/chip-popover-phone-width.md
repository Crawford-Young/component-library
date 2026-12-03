---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: the event popover stays inside the viewport at phone width. When neither side of the chip has room for the 288px panel, it opens below the chip instead of off-screen; with room beside the chip it opens to the right as before. Its width is also capped to the viewport.
