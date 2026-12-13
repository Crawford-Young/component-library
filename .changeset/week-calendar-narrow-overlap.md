---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` keeps a title on overlapping events in a narrow day column: where splitting a group into side-by-side columns would leave a chip too narrow for its title (about 28px, e.g. a 7-day week on a 390px phone), the group cascades instead. The first event keeps the column and each later one is drawn over it, at least as wide as a title needs and clear of the first one's title start. The view measures each day column (before paint, and again on resize); in a column wide enough for the split (a 640px grid or wider for a same-start pair) layout is unchanged.
