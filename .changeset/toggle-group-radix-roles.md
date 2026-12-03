---
'@crawfordyoung/ui': minor
---

`ToggleGroup` now uses `@radix-ui/react-toggle-group` 1.2 and its roles: `type="single"` renders a `radiogroup` (items stay `radio` with `aria-checked`), and `type="multiple"` renders a `toolbar` (items are buttons with `aria-pressed`). Both used to render `role="group"`. If your tests or selectors query the group role (for example `getByRole('group')` on a touch rail), switch to `radiogroup` or `toolbar`.
