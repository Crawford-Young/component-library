---
'@crawfordyoung/ui': patch
---

Component accessibility and runtime fixes:

- `Checkbox`: scope checkmark and indeterminate dash `stroke-dasharray`, `stroke-dashoffset`, and `animate-draw-check` under `motion-safe:` so marks render immediately with `stroke-dashoffset: 0` under `prefers-reduced-motion: reduce`.
- `Toaster`: pass `className={cn('toaster group', className)}` to Sonner so `group-[.toaster]:*` theme classes activate while preserving caller `className`.
- `CommandDialog`: nest sr-only `DialogTitle` and `DialogDescription` inside `DialogContent` for proper Radix Dialog wiring and clean closed DOM.
- `TokenChip` and `ActionConfirmCard`: replace hardcoded status/tone colors with semantic `text-warning-text`, `text-destructive-text`, `text-success-text`, and `text-info-text` tokens (plus AA-safe goal and light success badge tints); add `aria-label` on `ActionConfirmCard`'s deny reason input, `focus-visible` rings on interactive buttons, and always render the `entityType` badge even when `date` and `time` are omitted.
- `Combobox`, `DatePicker`, `DateRangePicker`, and `PaginationControl`: add explicit `type="button"` on all non-submit buttons.
- `ChatPanel`: cap width with `max-w-full` for narrow mobile viewports, mark closed off-screen panel `aria-hidden` and `inert`, close on `Escape` when open, and raise the close button hit target to 36×36px with a `focus-visible` ring.
- `DataTable`, `SleepToggle`, `DatePicker`, and `TaskTimeFields`: replace static DOM IDs (`page-size-select`, `sleep-toggle`) with `React.useId()` and forward optional `id` through `DatePicker` so `TaskTimeFields`'s `Date` label associates with the date trigger button.
