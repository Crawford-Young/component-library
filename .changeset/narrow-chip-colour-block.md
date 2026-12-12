---
'@crawfordyoung/ui': patch
---

`WeekCalendarView`: a grid chip too narrow for its title's first letter and an ellipsis (the title's 2em claim; 20px inside the chip's padding, 36px for a locked chip, whose title keeps 16px for the resting lock) renders as a colour block with no text, so a phone week never shows a cut glyph. The text is clipped away `sr-only` style by a container query, so the trigger keeps its accessible name, opens its popover, and keeps its overlay edge and focus ring. The resting lock hides only on a chip under 14px, where its icon would be cut. Desktop layout is unchanged; a `CalendarEventChip` outside a container renders as before (#289).
