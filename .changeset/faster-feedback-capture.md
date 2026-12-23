---
'@crawfordyoung/ui': patch
---

`FeedbackWidget`'s screenshot is faster. It now copies only the style
properties that can show in a still image (no transition, scroll or logical duplicates, and
only the custom properties that inline styles, SVGs and `<style>` elements use) and skips elements that are
`display: none`. On a dense calendar week in Chromium at 1280x800 the median capture went from
2.6-3.9 s to 1.0-1.8 s.
