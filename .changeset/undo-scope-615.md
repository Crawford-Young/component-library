---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` Ctrl/Cmd+Z restores a deleted event only when the key comes from inside the calendar or from no focused element, so native undo in fields elsewhere on the page is no longer blocked (#615).
