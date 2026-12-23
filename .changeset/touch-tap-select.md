---
'@crawfordyoung/ui': minor
---

`WeekCalendarView`: on touch, once a long press has selected an event, a tap on another timed event
adds it to the selection and a tap on a selected one takes it out, where a tap used to open the event. With
nothing selected, and on all-day events, a tap opens the event as before. Mouse, pen and keyboard are unchanged.
`CalendarEventChip` has a new `tapToSelect` prop for the same behaviour, off by default.
