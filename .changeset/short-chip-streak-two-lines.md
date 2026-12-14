---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: the default event popover shows the streak ("N-day streak" with a flame) under the time, so a one-line chip whose time line, and the streak on it, wraps away still shows it (#344). A one-line (under 30 minutes) chip tall enough for the title line plus the time line shows the time on the second line instead of clipping it (#345): from 24px of chip height at the default 10px text, so a 15-minute chip at `hourHeight` 96, or a 26-29 minute chip at the default 56.
