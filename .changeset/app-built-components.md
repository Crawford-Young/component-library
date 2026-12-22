---
'@crawfordyoung/ui': minor
---

Things the apps had each built for themselves:

- `ToggleGroup`: `disallowDeselect` (with `type="single"`) makes pressing the selected item do nothing, so `onValueChange` is never called with `''`.
- `CopyButton`: a `Button` that copies `value`, shows "Copied" or "Copy failed" for two seconds and announces it to screen readers. `onCopyResult` reports the outcome, e.g. for a toast.
- `ConfirmDialog`: one question and one action, on top of `AlertDialog`. An async `onConfirm` holds the dialog open while it runs and cannot be started twice; if it rejects, the dialog stays open. The rejection is not reported anywhere, so show the error in `onConfirm`. `tone` defaults to `default`, unlike `AlertDialogAction`, so a dialog that deletes something passes `tone="destructive"`.
- `Progress`: `tone="warning"`.
- `useMatchMedia(query)`: the library's own media query hook, now exported. `false` on the server and while hydrating.

Changed look: the default `Progress` bar uses `--accent-text` instead of `--accent`, a darker green in the light theme, because the old one did not stand out enough from its track (2.31:1, WCAG asks for 3:1). The default dark theme looks the same; the CarsickYak theme changes to its own `--accent-text`.
