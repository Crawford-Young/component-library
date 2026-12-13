---
'@crawfordyoung/ui': patch
---

`EventCreateForm` all-day creates always emit an end after the start: start is the local midnight of the first day and end is the exclusive local midnight after the last day (an overnight range covers two days). The "New activity…" request keeps the drawn timed bounds, so with All day ticked an overnight drag (23:00 → 01:00) now reports the next day's 01:00 end instead of an end before its start. Timed overnight behaviour is unchanged.
