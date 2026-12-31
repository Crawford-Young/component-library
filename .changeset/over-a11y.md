---
'@crawfordyoung/ui': patch
---

Overlays and narrow screens at large text:

- `CommandDialog` stays within the screen height and scrolls only its list.
- `FormDialog` scrolls as a whole on screens 32rem high or less, so the footer is not clipped.
- `ChatPanel` moves focus into the panel on open, keeps Tab inside it when `modal`, and returns focus on close.
- `BottomNavItem` shrinks so every item stays on screen. Long labels truncate.
- `ActionConfirmCard` announces the result with `role="status"` and keeps focus on it.
- `PopoverContent` is capped to the room beside the trigger, or half the screen less 2rem if that is more, and scrolls.
- `PaginationControl` wraps with any pointer. Beside other content in a tight row it can now take two lines; add `shrink-0` to keep it on one. A focused Previous or Next that reaches the end is `aria-disabled`, not `disabled`, until it loses focus.
- `BrandSplash` wordmark shrinks and wraps on narrow screens (a name of about ten letters can still run a few pixels past the edge), and its accent half uses `--accent-text` for light theme contrast.
