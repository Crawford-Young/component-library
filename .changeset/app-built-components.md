---
'@crawfordyoung/ui': minor
---

Things the apps had each built for themselves:

- `ToggleGroup`: `disallowDeselect` (with `type="single"`) makes pressing the selected item do nothing, so `onValueChange` is never called with `''`.
- `CopyButton`: a `Button` that copies `value`, shows "Copied" or "Copy failed" for two seconds and announces it to screen readers. `onCopyResult` reports the outcome, e.g. for a toast.
- `ConfirmDialog`: one question and one action, on top of `AlertDialog`. An async `onConfirm` holds the dialog open while it runs and cannot be started twice, and a double click or a held Enter confirms once even when the parent asks its next question in the same open dialog; if it rejects, the dialog stays open. The rejection is not reported anywhere, so show the error in `onConfirm`. `tone` defaults to `default`, unlike `AlertDialogAction`, so a dialog that deletes something passes `tone="destructive"`.
- `Progress`: `tone="warning"`.
- `useMatchMedia(query)`: the library's own media query hook, now exported. `false` on the server and while hydrating.

Changed look: the default `Progress` bar uses `--accent-text` instead of `--accent`, a darker green in the light theme, because the old one did not stand out enough from its track (2.31:1, WCAG asks for 3:1). The default dark theme looks the same; the CarsickYak theme changes to its own `--accent-text`.

Windows high contrast (forced colors): selected, checked and current states that were only a background, text colour or ring were invisible there and now show. `Toggle`, `ToggleGroup`, `CalendarViewSwitcher`, pill `Tabs`, `FilterChip`, `Pagination`, `PaginationControl`, `BottomNavItem`, active `Sidebar` items, `TimeInput` AM/PM and the `DatePicker` calendar's selected day are filled with the system highlight colour; underline `Tabs`, a current `ListRow`, a selected `TableRow`, `AgentNodeCard`, `AgentNodeRing` and `MonthCalendarView` event get a highlight line. Colour swatches keep their colours, and `Switch`, `Slider` and `Progress` show their track and fill. Filled controls set `forced-color-adjust: none` while selected, so an icon or badge with its own colour inside one keeps that colour. Normal rendering is unchanged, except that a `Toggle` or `ToggleGroupItem` used as a tooltip's trigger now keeps its on look, which the tooltip used to remove.
