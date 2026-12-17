---
'@crawfordyoung/ui': minor
---

`AppShell` gains an optional `bottomNav` slot and the library adds `BottomNav` / `BottomNavItem`: a phone tab bar fixed to the bottom edge below `md` (64px plus `env(safe-area-inset-bottom)`, a `<nav>` named "Main navigation"), up to 5 items with the icon over the label, at least 44px each, `isActive` marking the current one with `aria-current="page"`, and `asChild` for a framework Link or a button. With `bottomNav` set, below `md` the shell hides the sidebar rail, pads its main by the bar's height so the last content scrolls clear of it, and takes the dynamic viewport height; at `md` and up the layout is unchanged. Closes #245.
