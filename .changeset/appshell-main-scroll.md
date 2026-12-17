---
'@crawfordyoung/ui': patch
---

`AppShell`: the scrolling `<main>` is now always a tab stop, even when its content fits or has its own focusables (`tabIndex={0}`, inset focus ring), so overflowing content with nothing focusable in it can be scrolled from the keyboard (axe `scrollable-region-focusable`). Focus order is sidebar, topbar, main, then the main's own content.
