---
'@crawfordyoung/ui': patch
---

Overlays no longer animate when the viewer has `prefers-reduced-motion: reduce`. `Popover`, `DropdownMenu`, `ContextMenu`, `Select`, `NavigationMenu`, `HoverCard`, `Dialog`, `AlertDialog`, `Sheet` and `Tooltip` now apply their open/close animations only under `motion-safe:`. Before, a `data-[state=…]:animate-in` class outranked `motion-reduce:animate-none` on CSS specificity, and the dialogs and sheet had no reduced-motion rule for animations at all. Nothing changes without a reduced-motion preference.
