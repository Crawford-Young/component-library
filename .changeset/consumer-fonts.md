---
'@crawfordyoung/ui': patch
---

A consumer's own fonts now win over the library's defaults. `styles.css` and `themes/carsickyak.css` set `--font-sans`, `--font-serif` and `--font-mono` as low-specificity defaults in the `theme` cascade layer, so a `next/font` variable class, a `:root` rule or a Tailwind `@theme` block overrides them whatever the import order and wherever the theme class sits. The preset maps `font-serif` to `--font-serif`, as it already did for sans and mono. With no fonts set, the rendered defaults are unchanged, except that a CarsickYak theme class on a nested element now sets the default serif for the whole page rather than for that element only.
