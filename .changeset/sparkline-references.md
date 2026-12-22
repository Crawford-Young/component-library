---
'@crawfordyoung/ui': minor
---

A line sparkline, and targets on `TrendChart`:

- `Sparkline`: a small inline SVG line for a table cell or list row (`values`, required `label`, `color` 1..6, or `'current'` to take the text colour from a class or `style`), scaled to its own lowest and highest value and sized with `className`. `null`, missing and non-finite values are gaps, a lone value between gaps is a dot, and no values draw a dashed baseline. It ships no recharts.
- `TrendChart`: `references` draws horizontal target lines (`{ label, value }`) and bands (`{ label, from, to }`). The axis extends to show them, and each is named with its value in the legend, the `aria-label` and the table caption. Without the prop nothing changes.
- `TrendChart`: `yDomain="data"` fits the lines' axis to their values and the references instead of starting it at zero (the default, unchanged), for narrow-range values such as weight.
- `TrendChart`: with `background` set, y-axis labels that fit the 60px axis are no longer cut off. The hidden background axis took their place and pushed them outside the chart.
- `TrendChart` and `StackedBarChart`: the screen-reader table no longer makes a phone page scroll sideways. It now sits in a visually hidden wrapper; its caption and cells are unchanged.
