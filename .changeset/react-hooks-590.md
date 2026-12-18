---
'@crawfordyoung/ui': patch
---

`ProgressLine` that mounts with `active` now renders its line on the first render instead of one effect later; internal state handling in `Sidebar`, `BorderTrace`, `TimeInput`, `SplitText` and `FeedbackWidget` moved off render-time ref writes and effect-driven `setState` (react-hooks compiler rules re-enabled), with no other behaviour change.
