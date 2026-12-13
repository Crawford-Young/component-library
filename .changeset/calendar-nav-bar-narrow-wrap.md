---
'@crawfordyoung/ui': patch
---

`CalendarNavBar`: where the Day / Month / Year selects and the next button do not fit beside the previous / Today buttons (toolbar under about 348px, so 360 and 320px phones), they wrap together onto their own row and the Month select keeps room for "September" (was clipped to "Se" at 360px and empty at 320px, failing axe `target-size`). Plain flex-wrap, no container query, so the bar keeps its content width in any shrink-to-fit parent. Tab order still follows the visual order. Toolbars from about 348px to 381px (viewports about 382-415px, including 390 and 412px phones) still show one row with a clipped long month name (the #356 behaviour), and 390px is unchanged.
