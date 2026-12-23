---
'@crawfordyoung/ui': patch
---

The feedback screenshot now shows inner containers where they are scrolled to. It used to show them
from the top, so on an app that scrolls its main area rather than the window, the picture missed
what was being reported.

On a page with a `<style>` in its body, elements with `display: none` stay in the picture's markup,
without their contents, when one of those rules counts siblings (`:first-child`, `+`), so the rule
still blurs or covers the same element. Hidden videos, canvases and iframes are left out even then.
