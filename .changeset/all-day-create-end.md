---
'@crawfordyoung/ui': patch
---

`EventCreateForm` all-day creates always emit an end after the start: start is the local midnight of the first day and end is the exclusive local midnight after the last day (an overnight range covers two days). Timed overnight behaviour is unchanged.
