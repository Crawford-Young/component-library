---
'@crawfordyoung/ui': patch
---

`MonthCalendarView`: the "+N more" popover rows get the same two-band focus ring as a pill, and the today day-number button swaps its `--ring` ring (1:1 against the `bg-primary` disc in dark, 1.49:1 in light) for those bands, so every focusable shows a 3:1 indicator in both themes.
