---
'@crawfordyoung/ui': patch
---

Accessibility fixes for form, data and display components.

- `NumberInput`: the field can be cleared and retyped. A value outside `min`/`max` is clamped on blur. A stepper at its limit is `aria-disabled` instead of `disabled`, so it keeps focus and stays in the Tab order. A test that expects `toBeDisabled()` there needs to check `aria-disabled` instead.
- `FormField`: the control gets `aria-describedby` and `aria-invalid` from the description and message. Every description shown is included. The message is announced with `role="alert"`.
- `DataTable`: the pagination row wraps on narrow screens and with large text.
- `ScrollReveal`, `StaggerReveal`, `SplitText`: content not yet revealed is printed.
- Forced colours: legend swatches, `XpBar`, `ContextGauge`, `Sparkbars`, `InlineStackedBar` and `StatusDot` stay visible.
- `AgentNodeCard`: long content truncates to the parent width.
- `Switch`, `ResizableHandle`: larger hit areas on touch screens. They look the same. A `ResizableHandle` answers about 12px to each side. A `Switch` answers up to 7px beside it, 4px above and 14px below, like a `Checkbox`, so leave 8px between it and a control before it.
- `ScrollArea`: the focus outline is visible. `aria-label` or `aria-labelledby` now names the scrolling viewport, which becomes a `region`; a root with its own `role` keeps the name too.
- `StackedBarChart`, `TrendChart`: the wrapper is no longer `role="img"`; the name is on the focusable chart inside it (`role="application"`). Tests that query these charts by the `img` role need `application`.
- `ScoreHistory`: the chart is named and has a screen reader data table.
