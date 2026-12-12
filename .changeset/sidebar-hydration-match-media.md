---
'@crawfordyoung/ui': patch
---

`Sidebar` reads its stored collapsed preference after mount, so a stored `true` no longer mismatches the server render on hydration (it still starts collapsed below `md`). `useMatchMedia` and `startBrandHandoff` no longer throw where `window.matchMedia` is missing (jsdom).
