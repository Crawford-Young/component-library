---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a resize that ends where it began (a press-release on a handle, or a drag clamped back to the original edge) commits nothing. `onEventResize` is not called and `confirmLockedChange` no longer prompts for a no-op on a locked event. A resize that changes the event fires both as before.
