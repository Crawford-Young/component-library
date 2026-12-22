---
'@crawfordyoung/ui': patch
---

`Sidebar` no longer slides the page after first paint. On a phone, server-rendered HTML already has the collapsed width with its `SidebarItem` and `SidebarBrand` labels hidden, and applying the starting state (phone width or a stored collapse) changes the width at once. The width animates only when the user presses the toggle, or when a controlled `collapsed` changes. A width set through `className` is left alone. `SidebarContextValue` gains an optional `pending`, true until the starting state is read, for labels you render from `SidebarContext` yourself.
