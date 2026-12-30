---
'@crawfordyoung/ui': patch
---

Dialogs, sheets, popovers, menus, selects, hover cards, tooltips and `MobileNav` fade, zoom and
slide again when they open and close. They had been running a 150ms animation that changed
nothing. Reduced motion still turns it off. Tests that click straight after opening one may need
to wait for the animation to end.

`TrendChart`, `StackedBarChart` and `DayTimeline`: the hidden data table no longer lengthens the
page with blank space when the chart is in a scrolling area.

`LiveFeed`: `threshold` now only sets how near the end a scroll down must get to resume following.
It no longer allows a small scroll up without stopping.
