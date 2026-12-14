---
'@crawfordyoung/ui': patch
---

`CalendarEventChip`: the default event popover shows the streak ("N-day streak" with a flame) under the time, so a one-line chip whose time line, and the streak on it, wraps away still shows it (#344). A one-line (under 30 minutes) chip's row is as many whole 12.5px lines as the chip holds (#345), so where two fit (25px at the default 10px text: a 15-minute chip at `hourHeight` 100, a 27-29 minute chip at the default 56, a chip listed in a sleep-zone popover) the time shows on line two; a time wider than the chip there is hidden, never cut, and a chip with no definite width still sizes to its title.
