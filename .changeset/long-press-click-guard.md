---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: the click that ends a touch long-press select is swallowed wherever it lands, so it no longer opens the popover of the event that the selection toolbar shifted under the finger (#280). The next tap opens a popover as before.
