---
'@crawfordyoung/ui': patch
---

`MonthCalendarView` event pills draw the same focus ring as a calendar chip: two inset bands, 1px of `--ring` at the edge (3:1 on the page) and 2px of the text colour inside it (4.5:1 on the fill), for named and `colorHex` pills alike. The `--ring` ring it replaces measured 1.25 to 2.49:1 against named pill fills. A selected pill keeps its outset ring while focused. In forced-colours mode Tailwind 3 consumers get an outline inside the pill.
