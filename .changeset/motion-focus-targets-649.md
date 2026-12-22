---
'@crawfordyoung/ui': minor
---

Motion, focus, hit-target and icon fixes across the library (#649).

- **Reduced motion:** `ScrollReveal`, `StaggerReveal`, `SplitText`, `ProgressLine` and `BrandSplash` show their final state at once, before and after hydration (`BrandSplash` still calls `onComplete`, and unmounts even when that prop changes during its fade); reveals are also visible with JavaScript off. `CountUp` shows its final value where `IntersectionObserver` is missing. `Sidebar`, `SidebarItem`, `SidebarBrand`, `Select`, `Tabs`, `Progress`, `HeroCard` and `EmptyState` drop their transitions.
- **Focus:** `Sidebar`'s toggle, `SidebarItem`, a linked `SidebarBrand`, the `DatePicker` month / year options and the `NumberInput` steppers show a keyboard focus ring. `Select`, `Sheet`'s close button, `Badge`, `PaginationLink`, the `ActionConfirmCard` reason field and `DataTable`'s rows-per-page select ring on `:focus-visible` only; a `Select` trigger shows no ring after a mouse pick and shows it after a keyboard pick. Overrides written as `focus:ring-*` on `Select`, `Badge` or `PaginationLink` must become `focus-visible:ring-*`.
- **Hit targets:** `Sheet`'s close button and `DataTable`'s expander and expand-all button are 24px, 44px on coarse pointers. A dense interactive `AgentNodeRing` answers to 24px (44px coarse) around its dot without a bigger layout box. `ActionConfirmCard` buttons, the `ChatPanel` close button, `PaginationControl` (wraps on a phone), `SidebarItem` and the `NumberInput` steppers are 44px on coarse pointers. `NumberInput` is at least 136px wide there, so its value stays visible; a column narrower than that needs widening.
- **Icons and numbers:** icons in `size="touch"` `Button`, `Toggle`, `ToggleGroup` and `ListRow` are 24px (were 32px), `EmptyState` icons 24px (were 28px). `ChatFab`, `ChatPanel` and `CalendarEventChip` draw Lucide icons. `PaginationControl` and `NumberInput` use tabular figures. The selected `RadioGroupItem` uses `--accent-text` (light: 2.54 to 5.48:1 on the page).
- **`Spinner`** stays deprecated and exported until the next major; its JSDoc and the README map each prop to `BorderTrace`.
