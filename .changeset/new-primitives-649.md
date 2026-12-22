---
'@crawfordyoung/ui': minor
---

New primitives and variants (#649):

- `ThemeToggle`: light / dark icon button, controlled by `theme` / `onThemeChange` (next-themes' `resolvedTheme` / `setTheme` fit as they are), with its own tooltip; safe to server-render, no layout shift, 44px on coarse pointers.
- `ChoiceCard`: one option of a `RadioGroup` as a card. Selected is an accent border, a light tint and a check, so it does not compete with a primary button.
- `EmptyPanel`: `EmptyState` in a bordered surface panel, `size` `panel` or `compact`.
- `Badge`: tinted `success-subtle`, `warning-subtle`, `destructive-subtle` and `info-subtle` variants.
- `DataTable`: column `meta.align: 'right'` right-aligns the header (sort button included) and cells with tabular digits; selected rows show as selected (`data-state="selected"`).

Changed looks:

- `Toggle` and `ToggleGroup`: the on state is a tint (`accent-subtle` fill, `accent-text`, accent border) instead of a solid accent fill. The default variant now always has a 1px border, so it is 2px wider.
- `DataTable`: a pinned column takes the colour of the panel it sits in and of a selected row. It reads `--panel-surface`, which `Card`, `Dialog` and `Sheet` set; set it on a panel of your own whose background is not the page's.
- `EmptyState`: a `null` icon draws no empty circle.
