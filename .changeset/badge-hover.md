---
'@crawfordyoung/ui': patch
---

`Badge` labels no longer change colour on hover. Only a badge that is itself a link or button (`asChild` around an `<a>` or `<button>`, or `badgeVariants()` on one) still does. If you set your own hover fill on such a badge, write it as `[:is(a,button)&]:hover:bg-…` so it replaces the built-in one.
