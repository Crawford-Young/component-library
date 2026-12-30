---
'@crawfordyoung/ui': patch
---

An all-day event in `WeekCalendarView` now says it is locked in its accessible name (`lockedLabel`), like a timed event does. The date pickers' day buttons are named without the ordinal ("June 17, 2026" rather than "June 17th, 2026") and the month and year dropdowns start with their visible text ("January, Choose the Month"), so the open picker passes the `label-content-name-mismatch` check. Tests that look these buttons up by name need the new names.
