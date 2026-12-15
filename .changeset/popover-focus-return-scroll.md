---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` and `CalendarEventChip`: closing an event popover or a day's list (the "N events continue" strip, the sleep-zone markers) with Escape no longer scrolls the page. Focus still goes back to what opened it, but a whole-day strip on a phone, taller than the part of the page on screen, is no longer scrolled into view (#452).

`WeekCalendarView` in light theme: the "N events continue" strip and the sleep-zone markers ("2 while asleep", "N outside hours") now darken on hover, to the `--border` shade, and only on devices that can hover, so a tapped one does not stay dark. In the default theme their hover colour used to match their resting one (#442, #453); in the CarsickYak theme they used to lighten slightly on hover and now darken too. Dark theme is unchanged.
