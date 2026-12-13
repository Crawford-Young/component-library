---
'@crawfordyoung/ui': patch
---

`EventCreateForm` all-day creates always emit an end after the start: start keeps the drafted start and end is the exclusive local midnight after the last day (an overnight range covers two days). Timed overnight behaviour is unchanged.
