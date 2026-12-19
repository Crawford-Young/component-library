---
'@crawfordyoung/ui': patch
---

`hoverShrinkCreate` follow-ups (#263): a 30-minute chip's edge strip is 8px tall and no longer covers the end resize handle's corner; the stored unshrunk box follows the grid when it scrolls; its width now excludes the day column's 1px border (the chip restores the moment the pointer leaves it); only the chip the pointer shrank animates its width; the gutter pixels are one shared constant.
