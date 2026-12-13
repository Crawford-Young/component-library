---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a press and release on a resize handle that never leaves the slot under the pointer (jitter included, even where the 6px handle straddles two slots) now commits the event unchanged, for either edge and any length (a 10:00-10:10 event no longer becomes 09:45-10:10 from a start-handle press, or 10:00-10:15 from an end-handle press). A resize-end drag on an event ending on a later day that moves and comes back to the column bottom now ends the event at that day's midnight instead of keeping the later-day end.
