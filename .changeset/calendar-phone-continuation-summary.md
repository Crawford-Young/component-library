---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: in a phone-width day column (under about 52px, as a 390px phone's week view) two or three multi-day events' middle days now draw as one "N events continue" strip, as four or more always did, instead of strips a few px wide that were too small to press. A lone middle day stays a strip, and wider columns (a 1-day phone view, tablets, desktops) keep splitting two or three into strips (#441).
