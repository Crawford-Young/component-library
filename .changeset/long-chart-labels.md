---
'@crawfordyoung/ui': patch
---

Long chart labels with no spaces now wrap instead of running off the right edge, in `ChartLegend`, the legends and hover cards of `TrendChart` and `StackedBarChart`, and in the `DayTimeline` legend. Chart hover cards are at most 256px (or 65% of the window) wide, a long value wraps before its label does, and the colour swatches keep their size.
