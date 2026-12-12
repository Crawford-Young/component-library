---
'@crawfordyoung/ui': patch
---

Focus stays visible under forced colours (Windows High Contrast) at the remaining `outline-none` sites, whichever Tailwind major compiles the classes (#308): every `focus:outline-none` (`Badge`, `Sheet` close, `DataTable` sort / expand / page-size controls, `ActionConfirmCard` input, `TimeInput`, `NumberInput`, `PaginationControl`, `SelectTrigger`, `NavigationMenuTrigger`, `DatePicker` caption, `RadioGroup` item) is the same transparent 2px outline in standard `focus:` utilities. `SelectItem` and `NavigationMenuLink` outline only the focused item, `CommandItem` only the selected one (cmdk keeps focus in the input), the `CommandInput` row outlines itself while its input has focus, and the `ResizableHandle` keeps a `focus-visible:` outline. No change outside forced colours.
