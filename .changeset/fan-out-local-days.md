---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` Shift+drag create fans out by local calendar day: each copy keeps the drawn wall-clock time on its own day, so in a zone whose DST change skips midnight (America/Santiago, 6 Sep 2026) an all-day copy still starts at its day's local midnight and a timed copy keeps its drawn time instead of inheriting the first day's shifted hour. Copies are emitted as the same offsetless local text a single-day create emits. An all-day range that wraps past midnight now creates one non-overlapping day per counted event, matching the form's "Creates N events".
