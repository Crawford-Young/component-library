---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: the text-less band and the resting-lock / title-reserve band are now exact complements (`not (max-width: …)`), so exactly one applies at every fractional width in every engine; before, Chromium's 1/64px query tolerance could match both for one step.
