---
'@crawfordyoung/ui': minor
---

`WeekCalendarView`: new optional `onCreateMoreOptions(draft)` adds a "More options" button to the create popover (renamed with `createMoreOptionsLabel`). Pressing it closes the popover, creates nothing, and passes on an `EventCreateMoreOptionsPayload`: the `onEventCreate` fields as typed so far (`title` may be empty) plus `dayCount`. Focus does not return to the grid, so the app's own form keeps it.

Dragging an event sideways to another day keeps its minutes (9:10 stays 9:10, no longer 9:00). A drag that changes the time still snaps to quarter hours.
