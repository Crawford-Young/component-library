---
'@crawfordyoung/ui': patch
---

`ProgressLine` that mounts with `active` now renders its line on the first render instead of one effect later; an uncontrolled `Sidebar` mounted after hydration (a client-only `createRoot`, or a client-side navigation in a hydrated app) now starts in its preferred state (collapsed at phone width or with a stored collapse) on the first render instead of one effect later, with hydration still matching the server. Internal state handling in `Sidebar`, `BorderTrace`, `TimeInput`, `SplitText` and `FeedbackWidget` moved off render-time ref writes and effect-driven `setState` (react-hooks compiler rules re-enabled), with no other behaviour change.
