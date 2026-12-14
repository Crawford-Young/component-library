---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` day headers too narrow for the 3-letter label (about 240px with 7 days) now show a 2-letter label (Su, Mo, Tu, We, Th, Fr, Sa) chosen by a CSS container query, with the 3-letter name kept as screen-reader text, instead of clipping "Wed" mid-letter. Wider headers are unchanged.
