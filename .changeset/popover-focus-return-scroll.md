---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` and `CalendarEventChip`: closing an event popover or a day's list (the "N events continue" strip, the sleep-zone markers) with Escape no longer scrolls the page. Focus still goes back to what opened it, but a whole-day strip on a phone, taller than the part of the page on screen, is no longer scrolled into view (#452).

`WeekCalendarView` in light theme: the "N events continue" strip and the sleep-zone markers ("2 while asleep", "N outside hours") now darken on hover, to the `--border` shade, where before their hover colour matched their resting one (#442, #453). Dark theme is unchanged.
