---
'@crawfordyoung/ui': patch
---

Light theme: `--muted-foreground` darkens from `113 113 122` to `111 111 120`, so muted text on a `--muted` surface (inactive tab pills, chips, kbd) reaches WCAG AA: 4.53:1, up from 4.40:1. Dark theme unchanged. Apps that overrode the colour to get past AA (for example InstrumentTuner#42) can drop the override.
