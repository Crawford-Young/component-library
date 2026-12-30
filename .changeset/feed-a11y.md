---
'@crawfordyoung/ui': patch
---

`LiveFeed` stops following on any scroll up, even a few pixels, so a slow or animated scroll is no
longer undone by the next item. It resumes when you scroll back down to the end.

`ActivityCard` moves its streak, status and visibility group onto its own row when the card is too
narrow for it, instead of overflowing.
