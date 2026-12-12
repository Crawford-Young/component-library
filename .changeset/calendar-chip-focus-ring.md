---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: a keyboard-focused chip shows its focus ring on all four sides (#288). The ring was drawn outside the trigger, inside a chip root that clips its text, so only its left and right bars showed. It is now two bands inside the chip's own edge, drawn by the root while its trigger has `:focus-visible`: 1px of `--ring` (3:1 on the page in both themes) then 2px of the text colour (4.5:1 on the fill, named colour or `colorHex`). The cluster buttons draw the same bands on themselves. The selected ring, the overlay chip's 1px edge and chip geometry are unchanged; under forced colours an inset outline shows instead (consumers compiling with Tailwind 3; on Tailwind v4 `outline-none` is `outline-style: none`, a library-wide gap tracked separately).
