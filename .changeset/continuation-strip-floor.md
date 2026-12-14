---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: middle-day continuation strips are held to a 12px floor each, the strip lane growing past the left quarter up to half the day column; past that the strips split the half evenly, so three or more strips in a phone-width week column each keep an area of their own that a press reaches (#423).
