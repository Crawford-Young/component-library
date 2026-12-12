---
'@crawfordyoung/ui': patch
---

Focus indicators stay visible under forced colours (Windows High Contrast) whichever Tailwind major compiles the classes (#293): every `focus-visible:outline-none` became a transparent 2px outline spelled in standard utilities (`outline outline-2 outline-transparent outline-offset-2`; Tailwind 4's `outline-none` is `outline-style: none`, which forced colours cannot repaint), so a consumer's own `focus-visible:outline-*` colour passed through `className` still wins. `DropdownMenu` / `ContextMenu` items outline only the focused item. `CalendarEventChip` focus polish (#294): in forced colours the root draws the outline inside its edge, clear of the title; browsers without `:has()` get the focus bands on the trigger; the cluster button in the top-right corner follows the chip's radius.
