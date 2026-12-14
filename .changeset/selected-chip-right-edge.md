---
'@crawfordyoung/ui': patch
---

A selected `WeekCalendarView` chip that reaches the view's right edge or the end of the grid keeps its selection ring on all four sides. The view's scroll frame clipped the ring there (it sits outside the chip), in normal and forced colours: its right side in the last column, its bottom side on a chip ending where the grid ends (unless a fixed window's "outside hours" row follows the grid), both on a chip at that corner. A cut side is now drawn inside the chip's edge as the ring's own pattern: a 2px `--ring` line with a 1px page-colour stripe each side, so it reaches 3:1 on every event colour (3.77:1 light, 7.84:1 dark) and never reads as the focus ring. It paints under the chip's text, and while the chip has focus it sits inside the focus bands without crossing them at a corner. Forced colours draw it as a `Highlight` line inside the chip's edge. Chip size and layout are unchanged.
