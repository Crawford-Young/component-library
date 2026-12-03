---
'@crawfordyoung/ui': patch
---

Fix axe `aria-dialog-name` on the calendar popovers: the `CalendarEventChip` event popover dialog is now named by the event title (falling back to "Event" for a blank title, which also names the chip trigger), and the `WeekCalendarView` create popover dialog is named "New event".
