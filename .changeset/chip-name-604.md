---
'@crawfordyoung/ui': patch
---

`CalendarEventChip` no longer reads its start time twice in its accessible name: when only the start time shows, the visible text is `aria-hidden` and the sr-only range carries it ("Team standup, 9:00–9:30 AM").
