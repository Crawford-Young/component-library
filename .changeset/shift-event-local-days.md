---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` selection moves (`moveByDays` and the events following a group drag) keep an offsetless local-text event's written wall-clock time: an event at a skipped local midnight (`2026-09-06T00:00:00` in America/Santiago, which parses to 01:00) now lands at 00:00 on its new day instead of 01:00. An all-day event stored as an instant at the first instant of its local day keeps the start of the target day. Other `Z` / offset times keep the local time they are drawn at, and every moved time is still emitted as a `toISOString()` instant (#390).
