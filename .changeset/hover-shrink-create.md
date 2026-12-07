---
'@crawfordyoung/ui': minor
---

`WeekCalendarView` `hoverShrinkCreate` (default off, needs `onEventCreate`): hovering the right edge of an event chip with a mouse or pen shrinks it to 70% of its column slot so the freed area takes a normal drag-create; touch is unchanged and reduced motion resizes instantly. `CalendarEventChip` `onEdgeHover` renders the `aria-hidden` right-edge strip it listens on. The strip is pointer-only and not focusable (keyboard access to chips is unchanged); a keyboard user creates beside a chip through the existing controlled `createRequest` path (an app-side "New event" control), same as before.
