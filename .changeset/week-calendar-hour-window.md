---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: the hour window grows to hold every timed event on the shown days (#269). Its start drops to the earliest event's start hour and its end rises to the latest event's end hour (24 for an event running past midnight; never short of a chip's 15-minute minimum height). An event before `hourStart` or after the window's end now renders at its real time instead of being pinned to the top or drawn off the grid. All-day events never extend the window, and an event ending exactly at midnight no longer leaves an empty chip at the top of the next day. Chips are placed by local wall-clock time, like the hour labels, so they no longer sit an hour off after a DST change; an event with an unparseable end no longer empties the grid; and two short events just before midnight are laid out side by side where they are drawn.
