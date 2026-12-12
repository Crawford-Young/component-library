---
'@crawfordyoung/ui': patch
---

`MiniMonth` day, previous and next buttons draw the calendar's two inset focus bands (1px `--ring`, 2px text colour) instead of a plain `--ring` ring, which was invisible on the selected day in dark (ring equal to the `bg-primary` fill) and faint in light.
