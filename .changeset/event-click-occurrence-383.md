---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` `onEventClick` takes an optional second argument, `CalendarEventClickInfo` (#383): `source` (the stored event, with its real id, `start` and `end`), `occurrence` (the whole occurrence the clicked piece belongs to, never clipped to a day), `isOverflow` and `isRecurrence`. The first argument is unchanged, so a callback taking one argument keeps working: a continuation piece still arrives as `<id>:overflow:<date>` and a series instance as `<id>:recur:<date>`.
