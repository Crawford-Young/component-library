---
'@crawfordyoung/ui': minor
---

`MiniMonth`: `renderHeader` slot (context `MiniMonthHeaderContext`: `displayed`, `label`, `size`, `showMonth`, `showPreviousMonth`, `showNextMonth`; month announced from an sr-only live region), `size="touch"` (44px controls, 308px wide), Home/End/PageUp/PageDown keys. New `MiniMonthSelectHeader` preset (prev arrow, Month and Year selects, next arrow; its own entry, so `MiniMonth` alone does not pull in the Select) and `miniMonthYearOptions(currentYear, shownYear, span)`. `FOCUS_BANDS` is now exported from the barrel; a consumer's Tailwind must `@source` the package's `src/` to emit its classes.
