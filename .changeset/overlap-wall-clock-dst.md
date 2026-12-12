---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` overlap layout measures event spans in local wall-clock minutes, as the grid draws the chips, so on a DST-change day two events in the repeated 1 AM hour are set side by side instead of drawn on top of each other. Minute-aligned events on other days lay out unchanged; spans are measured in whole minutes, as the grid draws them.
