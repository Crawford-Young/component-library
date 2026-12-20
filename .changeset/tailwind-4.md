---
'@crawfordyoung/ui': minor
---

Tailwind CSS 4 and tailwind-merge 3 (#312). **Breaking for Tailwind 3 consumers:** the `tailwindcss` peer is now `^4`.

Consumer migration: swap `tailwindcss` + `autoprefixer` in PostCSS for `@tailwindcss/postcss`, then in your global CSS:

```css
@import 'tailwindcss';
@config '../tailwind.config.ts'; /* the config with presets: [cyUIPreset]; drop its content array */
@source '../node_modules/@crawfordyoung/ui/dist';
@import '@crawfordyoung/ui/styles.css';
```

Library classes are renamed for Tailwind 4 (`shadow-xs`, `backdrop-blur-xs`, `rounded-(--radius)`, left-to-right stacked variants) and render as before; under Tailwind 4 main's `rounded-[--radius]` on `HoverCard` / `Kbd` compiled to an invalid value, now fixed. `styles.css` sits in `@layer base`, so your `border-*` colours win in either import order. The preset drops `borderColor.DEFAULT` (the base layer paints the default border) and adds `animationTimingFunction` so `ease-out` / `ease-in-out` keep the brand curves on `tailwindcss-animate` overlays. `cn` uses tailwind-merge 3 and now also merges the preset's `duration-{instant,fast,base,slow,hero}`, `ease-{out,in-out,exit}` and `animate-*` classes. Focus outlines drop the bare `outline` token (Tailwind 4's `outline-<width>` sets the style). `FormField` keeps Tailwind 3's spacing between its parts (Tailwind 4's `space-y-2` dropped the gap under the inline label), and the `WeekCalendarView` "+N more" summary pads its vertical label on the physical top and bottom (Tailwind 4's `py-*` is logical, so it pointed sideways in `vertical-rl`).

Consumer-visible Tailwind 4 changes, inherited and not overridden: buttons get `cursor: default`, preflight zeroes table-cell padding, `space-y-*` / `divide-y-*` put the margin or border on the other side of each child, and the default palette is oklch, so components built on it (`CalendarEventChip` colours, `LeaderboardTable`, `PointBadge`, `StreakBadge`, `ActionConfirmCard`, `TokenChip`) shift a few shades. `hover:` / `group-hover:` styles apply only under `@media (hover: hover)`, so a tap on a touch screen no longer leaves them stuck on. `translate-*` now sets the separate `translate` property, so `Dialog` / `AlertDialog` zoom in already centred instead of jumping into place, and the `Select` popper's slide distance shifts slightly. `FormField`'s default gap is no longer replaced by a `space-y-*` in your `className`; pass `[&>:not([hidden])~:not([hidden])]:mt-N` to change it.
