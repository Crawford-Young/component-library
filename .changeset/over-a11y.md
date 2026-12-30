---
'@crawfordyoung/ui': patch
---

Overlays and narrow screens at large text:

- `Sheet` scrolls. Top and bottom sheets are at least a third of the screen and grow with their content. A sheet meant to be shorter than a third needs `min-h-0`. In top and bottom sheets a direct `h-full` child grows to fill the sheet.
- `Dialog` and `AlertDialog` are capped to the screen height and scroll. `CommandDialog` scrolls only its list. A full-screen `DialogContent` (`h-dvh w-screen max-w-none`) now needs `max-h-none` too.
- `FormDialog` scrolls as a whole on screens 32rem high or less, so the footer is not clipped.
- `ChatPanel` moves focus into the panel on open, keeps Tab inside it when `modal`, and returns focus on close.
- `BottomNavItem` shrinks so every item stays on screen. Long labels truncate.
- `ActionConfirmCard` announces the result with `role="status"` and keeps focus on it.
- `PopoverContent`, `DropdownMenuContent` and popper `SelectContent` are capped to the room beside the trigger, or half the screen less 2rem if that is more, and scroll.
- `Tabs` wrap when they do not fit; a `TabsList` with `overflow-x-auto` still scrolls on one row. A list height set below 2.5rem needs `min-h-0`.
- `PaginationControl` wraps with any pointer. A focused Previous or Next that reaches the end is `aria-disabled`, not `disabled`, until it loses focus.
- `BrandSplash` wordmark fits narrow screens, and its accent half uses `--accent-text` for light theme contrast.
- `StickyActionBar` wraps the label of a direct button or link wider than the bar.
