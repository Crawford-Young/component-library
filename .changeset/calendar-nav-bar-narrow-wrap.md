---
'@crawfordyoung/ui': patch
---

`CalendarNavBar`: below a 330px toolbar width the Day / Month / Year selects wrap onto their own row under the buttons, so the Month select keeps room for full month names (was clipped to "Se" at 360px and empty at 320px, failing axe `target-size`). The 390px single row is unchanged. The bar's root is now an inline-size container.
