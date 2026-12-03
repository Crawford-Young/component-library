---
'@crawfordyoung/ui': minor
---

Add `ListRow` and a `Button` `xs` size (#138). `ListRow` is a compact list row for popover lists: `leading` status, label (children), trailing `meta` and `action` slots. `ref`, `className` and other props land on the root row, so a hover or current-row background spans the action; for a current row, put `aria-current` on the `asChild` button or link and style the row with `has-[[aria-current=true]]:`. Interactive rows pass a `<button>` or `<a>` via `asChild`: it keeps its own props, becomes the focusable main hit area, and `action` renders as its sibling, so interactive elements never nest. `Button` `size="xs"` is a 28px in-row action (`text-xs`, 14px icons). `Badge` now forwards its ref (to the `div`, or to the `asChild` element), so a count badge works as a `PopoverTrigger` child on React 18 as well as 19.
