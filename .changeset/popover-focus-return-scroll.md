---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` and `CalendarEventChip`: closing an event popover or a day's list (the "N events continue" strip, the sleep-zone markers) with Escape no longer scrolls the page. Focus still goes back to what opened it, but a whole-day strip on a phone, taller than the part of the page on screen, is no longer scrolled into view (#452).
