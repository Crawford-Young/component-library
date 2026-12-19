---
'@crawfordyoung/ui': patch
---

Narrow the `tailwindcss` peer range from `^3 || ^4` to `^3.4 || ^4`. The components use `has-*` variants, which Tailwind added in 3.4, so 3.0 to 3.3 silently dropped those styles.
