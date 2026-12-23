---
'@crawfordyoung/ui': patch
---

The feedback screenshot now shows inner containers where they are scrolled to. It used to show them
from the top, so on an app that scrolls its main area rather than the window, the picture missed
what was being reported.

On a page with a `<style>` in its body, an empty hidden element now stands in for each `display: none`
element left out of the picture, so a rule such as `:first-child` or `.a + .b` still blurs or covers
the same element.
