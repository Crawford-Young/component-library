---
'@crawfordyoung/ui': patch
---

Bump Radix and other runtime dependencies to their latest minor. Wrapper components now set their own `displayName` (for example `Switch`, `DialogTitle`) because newer Radix primitives no longer expose one. `@radix-ui/react-toggle-group` is pinned to `~1.1.11` (was `^1.1.11`), so apps keep the current ARIA roles until #195 decides on the 1.2 roles (`radiogroup` and `toolbar`).
