---
'@crawfordyoung/ui': patch
---

Overlays and narrow screens at large text:

- `Sheet` scrolls. Top and bottom sheets stay a third of the screen, but at least 12rem where the screen has room; longer content scrolls. A `h-*` class still sets another height.
- `Dialog` and `AlertDialog` are capped to the screen height and scroll. `CommandDialog` scrolls only its list. A full-screen `DialogContent` (`h-dvh w-screen max-w-none`) is now inset by 1rem above and below; add `max-h-none` for the old full height. This is not handled for you.
- An area that scrolls inside a `Sheet`, `Dialog` or `AlertDialog` (a Tailwind `overflow-*` class or an inline style) is now `position: relative`, so hidden inputs inside it do not lengthen the layer. A sticky header beside it in a layer that also scrolls needs a `z-index`. A `static` class on the area opts out. An area that scrolls through your own stylesheet needs `position: relative` there.
- `FormDialog` scrolls as a whole on screens 32rem high or less, so the footer is not clipped.
- `ChatPanel` moves focus into the panel on open, keeps Tab inside it when `modal`, and returns focus on close.
- `BottomNavItem` shrinks so every item stays on screen. Long labels truncate.
- `ActionConfirmCard` announces the result with `role="status"` and keeps focus on it.
- `PopoverContent`, `DropdownMenuContent` and popper `SelectContent` are capped to the room beside the trigger, or half the screen less 2rem if that is more, and scroll.
- `PaginationControl` wraps with any pointer. A focused Previous or Next that reaches the end is `aria-disabled`, not `disabled`, until it loses focus.
- `BrandSplash` wordmark fits narrow screens, and its accent half uses `--accent-text` for light theme contrast.
