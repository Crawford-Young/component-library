---
'@crawfordyoung/ui': patch
---

Calendar accessibility (#222): `CalendarEventChip` cluster buttons (quick edit, quick delete, mark complete, lock) are 24×24px targets around unchanged 12px icons, so they pass axe `target-size` (WCAG 2.5.8); the title reserves 24/48px idle and 72/96px on hover to match. Below `sm`, and on touch (coarse-pointer) devices at any width, the chip renders no cluster, so a tap anywhere opens the popover, which now also carries the lock action (named by `lockLabel` / `unlockLabel`) when `onToggleLock` is wired. `TimeInput` steppers are at least 24px wide. The `WeekCalendarView` current-time label uses `accent-subtle-foreground` in the light theme (2.53:1 → AA); dark is unchanged.
