---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a chip drawn over another event has a 1px outline in the page background (`--background`), so a nested event stays its own event on a same-colour host, with or without `colorHex`; side-by-side chips are unchanged. `CalendarEventChip` at narrow widths keeps the title (at least its first letter and an ellipsis) and shows the start time whole or not at all, never cut mid-glyph; the time stays in the accessible name.
