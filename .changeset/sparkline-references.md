---
'@crawfordyoung/ui': minor
---

A line sparkline, and targets on `TrendChart`:

- `Sparkline`: a small inline SVG line for a table cell or list row (`values`, required `label`, `color` 1..6), scaled to its own lowest and highest value. `null`, missing and non-finite values are gaps, a lone value between gaps is a dot, and no values draw a dashed baseline. It ships no recharts.
- `TrendChart`: `references` draws horizontal target lines (`{ label, value }`) and bands (`{ label, from, to }`). The axis extends to show them, and each is named with its value in the legend, the `aria-label` and the table caption. Without the prop nothing changes.
- `TrendChart`: the y-axis labels are no longer cut off when `background` is set. The hidden background axis took their place and pushed them outside the chart.
