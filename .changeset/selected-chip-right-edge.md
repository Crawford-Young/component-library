---
'@crawfordyoung/ui': patch
---

A selected `WeekCalendarView` chip that reaches the view's right edge or the end of the grid keeps its selection ring on all four sides. The view's scroll frame clipped the ring there (it sits outside the chip), in normal and forced colours: its right side in the last column, its bottom side on a chip ending where the grid ends, both on a chip at that corner. A cut side is now drawn inside the chip's edge, a 2px `--ring` line (`Highlight` in forced colours) that steps inside the focus bands while the chip has focus. Chip size and layout are unchanged.
