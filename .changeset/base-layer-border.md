---
'@crawfordyoung/ui': patch
---

Stop library base CSS from overriding consumer utilities (#186).

- `styles.css`: the universal reset (`box-sizing`, `border-color: rgb(var(--border))`) and the `body` defaults now sit in the `base` cascade layer instead of being unlayered. Unlayered CSS beat every layer, so in Tailwind v4 apps it overrode each `border-*` colour utility. The reset is scoped as `html *` so its `--border` default outranks Tailwind v4's preflight whether `styles.css` is imported before or after `tailwindcss`.
- `cyUIPreset`: `borderColor.DEFAULT` is `--border`, so under Tailwind v3 (whose unlayered preflight now always wins over the layered reset) uncoloured borders keep the library colour. It adds no utility class. Tailwind v3 apps that use `styles.css` without `cyUIPreset` (unsupported) now get preflight's default border colour.
- `CommandItem`: disabled styles use `data-[disabled=true]:`. cmdk renders `data-disabled="false"` on enabled items, so the old presence variant faded every item and disabled its pointer events.
- `Sidebar` (uncontrolled): at phone width (below the `md` breakpoint, 768px) it now starts collapsed instead of expanded. The check runs in an effect after mount, so server and hydration renders are unchanged, and it is skipped where `window.matchMedia` does not exist (jsdom). The narrow default is not written to localStorage and does not fire `onCollapsedChange`.
