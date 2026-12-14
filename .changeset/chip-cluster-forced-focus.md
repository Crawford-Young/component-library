---
'@crawfordyoung/ui': patch
---

`CalendarEventChip` cluster buttons (quick edit, delete, complete, lock) keep their full 2px focus ring in forced colours where they meet the chip's edge: a focused button fills with `Canvas`, the chip's fill there, so the edge no longer shows through the ring and halves it. Normal colours are unchanged.
