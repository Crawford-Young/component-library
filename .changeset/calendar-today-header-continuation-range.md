---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` in light theme: today's day header now stands out from the other headers. Its fill used to be almost the same shade as the calendar around it (1.05:1 in the default theme); it is now the `--border` shade, and today's date is drawn in the main text colour so it stays readable on it. Dark theme is unchanged (#457).
