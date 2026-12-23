---
'@crawfordyoung/ui': patch
---

`WeekCalendarView` chips now lay out by the height they are drawn at, so a small `hourHeight` no longer cuts a title or a time through its middle. A chip with no room for two lines puts its title and time on one, a location or description shows only where its whole line fits, and a chip lower than one line of text draws the text smaller. A chip under 24px tall leaves its quick actions to the popover. At the default `hourHeight`, a 30-minute chip that also squeezed in a location or description now drops that line. All-day chips that open an event are 44px tall on touch. The colour swatches in the create form no longer show a white ring gap in dark theme.
