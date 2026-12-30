---
'@crawfordyoung/ui': minor
---

`CalendarNavBar`: the month and year selects wrap at large text sizes instead of covering each
other or Next. The selects are at least 24px tall, 44px on touch.

`DatePicker` and `DateRangePicker`: the calendar stays inside the screen and scrolls when cramped.

`DayTimeline`: bars, marks and the track stay visible in forced colours.

`MonthCalendarView`: Ctrl/Cmd+Enter or Space on an event toggles its selection. Day number
buttons no longer overflow narrow columns.

`TimeInput`: arrow keys and Home/End step the hour and minute fields. A stepped, refused or
clamped field shows `value`, and blur or Enter only calls `onChange` for typed text.

`Combobox`: accepts `id`, `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-invalid`
and a ref to the trigger. A labelled trigger still announces the chosen value. The list opens on
the chosen option and marks it "selected". The chosen option's accessible name is now
"X, selected", so tests matching the exact option name may need a change.
