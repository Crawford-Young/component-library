---
'@crawfordyoung/ui': patch
---

A selected `WeekCalendarView` chip that reaches the view's right edge keeps its selection ring on all four sides. The view's scroll frame clipped the ring's right side there (it sits outside the chip), in normal and forced colours; that side is now drawn inside the chip's right edge, a 2px `--ring` bar (`Highlight` in forced colours) that steps inside the focus bands while the chip has focus. Chip size and layout are unchanged.
