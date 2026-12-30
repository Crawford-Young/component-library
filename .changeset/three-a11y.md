---
'@crawfordyoung/ui': patch
---

- `TimeInput`: at large text on a narrow screen it wraps (AM/PM first, then the minutes) instead
  of running off the screen.
- `WeekCalendarView` / `CalendarEventChip`: an event's accessible name now says its day, and
  ", completed" for a completed one. Tests that match the whole name need updating.
- Upgrade note: if your app asks before a delete (from `onEventDelete`, `renderEventPopover` or
  `confirmLockedChange`), move focus yourself as your dialog closes. The calendar cannot see it
  close, and a dialog opened without its trigger leaves focus on the page body. In the dialog's
  `onCloseAutoFocus`, call `preventDefault()` and, if `document.activeElement` is the body, focus
  a stable element of yours, such as a wrapper around the calendar.
