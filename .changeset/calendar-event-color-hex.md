---
'@crawfordyoung/ui': minor
---

`CalendarEvent.colorHex` (#277): an optional per-event colour, `#rgb` or `#rrggbb`, that wins over `color` when valid. Only the background is needed: the text is black or white, whichever has the higher contrast on it, so it always reaches at least 4.5:1. An invalid value is ignored and the event falls back to `color`. It reaches `CalendarEventChip`, `WeekCalendarView`'s all-day row and drag ghosts, and `MonthCalendarView`'s pills; nothing inside a custom-coloured chip sets its own text colour or dims text with opacity. A custom chip's focus rings (trigger, cluster buttons, month pill) are drawn inset in its text colour. A named colour replaces a custom one: a swatch picked in the chip's edit form (none is preselected while `colorHex` shows), or an `editSelected` patch with `color` and no `colorHex`, emits `colorHex: undefined` explicitly. `ColorSwatchPicker`'s `value` is now optional (absent: no swatch selected).
