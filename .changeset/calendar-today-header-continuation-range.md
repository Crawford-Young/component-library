---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` in light theme: today's day header now stands out from the other headers. Its fill used to be almost the same shade as the calendar around it (1.05:1 in the default theme); it is now the `--border` shade, and today's date is drawn in the main text colour so it stays readable on it. Dark theme is unchanged (#457).

`WeekCalendarView`: the popover of a multi-day event's middle day now says when the whole event starts and ends, under a "Continues all day" line, e.g. "Mon 4, 8:00 PM – Thu 7, 8:00 AM" (24-hour when `use24h` is set). This also applies to events listed under the "N events continue" strip. Before, it only said "continues all day", and the narrow strip gave no other way to learn the range (#427).

`WeekCalendarView`: in a 7-day view under about 220px wide the day header's 2-letter weekday label was clipped; below the width that label needs, only the date is drawn. The header's accessible name (e.g. "Wed 6") is unchanged (#420).
