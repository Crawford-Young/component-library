---
'@crawfordyoung/ui': patch
---

`PopoverContent` and `HoverCardContent`: under forced colours (Windows High Contrast) an open box no longer draws an always-on outline beside its border. Their bare `outline-none` (Tailwind 3: a transparent outline on every instance, which forced colours repaint) is now a transparent outline on `:focus-visible` only, so a popover the keyboard focuses itself still shows one. Normal mode is unchanged in both themes.
