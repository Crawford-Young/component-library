---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`'s lock button no longer sets `aria-pressed`. It is an action button whose name says what a press does ("Lock event" / "Unlock event", or your `lockLabel` / `unlockLabel`). The pressed state on top of a state-dependent name made screen readers announce the state twice ("Unlock event, toggle button, pressed"). Tests that asserted `aria-pressed` on this button should assert the name instead.
