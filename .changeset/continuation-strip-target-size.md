---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` holds each middle-day continuation strip to 26px (was 12px), so split strips meet WCAG 2.5.8 target size through its spacing exception, and draws the "N events continue" summary wherever a day's strips can't each have that in half the column, at any width (two strips in a column under 104px, three under 156px; four or more as before). Strips no longer split the half-column cap into slices under the target size; a lone strip stays a strip, and in a narrow column it is now held to 26px capped at half the column (about 21.5px at 390px, was 12px), leaving less room for that day's other events.
