---
'@crawfordyoung/ui': patch
---

Stop library base CSS from overriding consumer utilities (#186).

- `styles.css`: the universal reset (`box-sizing`, `border-color: rgb(var(--border))`) and the `body` defaults now sit in the `base` cascade layer instead of being unlayered. Unlayered CSS beat every layer, so in Tailwind v4 apps it overrode each `border-*` colour utility. With Tailwind v4, import `styles.css` after `tailwindcss` so the library's `--border` default wins over preflight.
- `cyUIPreset`: `borderColor.DEFAULT` is `--border`, so under Tailwind v3 (whose unlayered preflight now always wins over the layered reset) uncoloured borders keep the library colour. It adds no utility class.
- `CommandItem`: disabled styles use `data-[disabled=true]:`. cmdk renders `data-disabled="false"` on enabled items, so the old presence variant faded every item and disabled its pointer events.
- `Sidebar` (uncontrolled): starts collapsed below the `md` breakpoint (768px), set in an effect after mount (SSR-safe). The narrow default is not written to localStorage and does not fire `onCollapsedChange`.
