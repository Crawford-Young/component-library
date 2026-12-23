---
'@crawfordyoung/ui': patch
---

Interaction fixes: the `NavigationMenu` trigger shows a focus ring on keyboard focus,
`NavigationMenuLink` shows an inset one,
`Pagination` wraps on narrow screens instead of scrolling the page sideways (`PaginationContent` now
centres its items), `CountUp` shows a
`to` value that changes after it first rendered (without counting again), and the `DataTable`
sort buttons and rows-per-page select and the `ActionConfirmCard` reason input are at least 44px
on touch screens.
