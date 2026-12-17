---
'@crawfordyoung/ui': minor
---

`Button` `default`, `sm`, `xs` and `icon` sizes reach a 44px minimum target on coarse (touch) pointers; fine pointers are unchanged (#248). Library parts built on `sm` buttons (`CalendarNavBar`, `FeedbackWidget`, the `LiveFeed` pill) grow to 44px on touch too. `Card` takes `size="compact"` (`p-4` instead of `p-6` on header, content and footer); exports `CardProps` and `CardSize` (#246).
