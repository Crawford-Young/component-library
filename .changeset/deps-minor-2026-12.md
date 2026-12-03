---
'@crawfordyoung/ui': patch
---

Bump Radix and other runtime dependencies to their latest minor. Wrapper components now set their own `displayName` (for example `Switch`, `DialogTitle`) because newer Radix primitives no longer expose one. `@radix-ui/react-toggle-group` stays on 1.1.x, since 1.2 changes the ARIA roles (`radiogroup` and `toolbar`).
