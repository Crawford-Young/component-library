---
'@crawfordyoung/ui': patch
---

`Sidebar` reads its stored collapsed preference after mount, so a stored `true` no longer mismatches the server render on hydration (it still starts collapsed below `md`), and a toggle still applies and fires `onCollapsedChange` when the preference write throws. `useMatchMedia` and `startBrandHandoff` no longer throw where `window.matchMedia` is missing (jsdom).
