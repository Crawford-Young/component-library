---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a selected "N events continue" strip that reaches the end of its scroll frame keeps the bottom side of its selection ring (#448), also while hovered; a hovered strip with keyboard focus keeps its focus indicator too. On a phone the continuation list opens where it shows every listed event whole: below or above the strip only where that side holds the whole list, else over the strip's visible part (#449). A phone strip or chip that a consumer's own scroll frame clips takes below or above only where the frame shows that edge of it, and opens over it from the top of the part the frame shows; only an ancestor that actually clips the trigger counts, not one outside a fixed or absolute panel's containing block, nor a `display: contents` wrapper (#447). The room below and above is still measured to the viewport, as before, so a popover there can cover a consumer's content beyond the frame, such as a header above it.
