---
'@crawfordyoung/ui': patch
---

`FeedbackWidget`'s screenshot is faster, with the same picture. It now copies only the style
properties that can show in a still image (no animation, transition, scroll or logical duplicates,
and only the custom properties an SVG or `<style>` element uses) and skips elements that are
`display: none`. On a dense calendar week in Chromium at 1280x800 the median capture went from
2.6-3.9 s to 1.0-1.8 s.
