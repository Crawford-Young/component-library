---
'@crawfordyoung/ui': patch
---

`CalendarNavBar`: the Month select no longer shrinks below its full width on 382-414px phones. The selects' flex basis is now their natural width (16rem), so they wrap onto their own row where they do not fit beside Previous / Today, instead of clipping "September".
