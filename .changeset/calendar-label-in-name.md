---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` / `CalendarEventChip`: accessible names now come from visible content, so axe 4.14's `label-content-name-mismatch` no longer fires (#167). Day-header button: name is still "Mon 4", but from its visible text (the `aria-label` is removed and the children are no longer `aria-hidden`). Chip trigger: `aria-label` removed; the name is the title, then the visible time / location / etc., then an sr-only ", <time range>" when the range is not shown visibly (e.g. "Team standup 9:00 , 9:00–9:30 AM"). Streak: reads "N-day streak" via sr-only text instead of an `aria-label` on the role-less span. Dev dependency `@axe-core/playwright` bumped to `^4.14` (axe-core 4.14.1).
