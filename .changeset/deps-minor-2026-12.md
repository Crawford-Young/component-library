---
'@crawfordyoung/ui': patch
---

Wrapper components now set their own `displayName` (for example `Switch`, `DialogTitle`, `CommandItem`), because newer Radix primitives and cmdk no longer expose one; `Sheet*` parts now report `Sheet*` names and `ScrollBar` reports `ScrollBar`. `@radix-ui/react-toggle-group` is pinned to `~1.1.11` (was `^1.1.11`), so apps keep the current ARIA roles until #195 decides on the 1.2 roles (`radiogroup` and `toolbar`). The repo's own lockfile moves to the latest Radix, recharts and dev-tool minors; the published dependency ranges are otherwise unchanged.
