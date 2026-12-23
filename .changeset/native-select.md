---
'@crawfordyoung/ui': patch
---

The calendar toolbar's day, month and year selects and `DataTable`'s rows-per-page select draw their own box and chevron instead of the browser's, so they stay readable in dark mode in WebKit, which could paint light text on a light native control.
