---
'@crawfordyoung/ui': patch
---

Dialogs, popovers, menus, selects and hover cards fade and zoom again when they open and close, and
tooltips when they open. Those beside a trigger slide out from it, a `Sheet` slides in from its
edge, `MobileNav` fades, and a newly shown `NavigationMenu` panel slides in sideways. They had been
running a 150ms animation that changed nothing. Reduced motion still turns it off. Tests that click
straight after opening one may need to wait for the animation to end.

`TrendChart`, `StackedBarChart` and `DayTimeline`: the hidden data table no longer lengthens the
page with blank space when the chart is in a scrolling area.

`LiveFeed`: `threshold` now only sets how near the end a scroll down must get to resume following.
It no longer allows a small scroll up without stopping.
