---
'@crawfordyoung/ui': patch
---

Narrow the `tailwindcss` peer range from `^3 || ^4` to `^3.4.19 || ^4`. The components use Tailwind 3.4 features (`has-*`, `forced-colors:`, `size-*`, the `min-w-*` / `min-h-*` spacing scale, `dvh`, the `/15` opacity step), so 3.0 to 3.3 silently dropped those styles, and 3.4.0 to 3.4.18 compile the calendar chip's `not(...) and (max-width: ...)` container variants as `max - width`, so a locked narrow chip kept its resting lock and title reserve.
