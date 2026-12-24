---
'@crawfordyoung/ui': patch
---

The calendar toolbar's day, month and year selects and `DataTable`'s rows-per-page select draw their own box and chevron instead of the browser's, so they stay readable in dark mode in WebKit, which could paint light text on a light native control.

`Toaster` takes its card colours from the design tokens, so a toast is dark in a dark app whatever the system theme is (it was white on a light system). Description, action, cancel and close buttons follow the tokens too, with a visible focus ring; `richColors` toasts keep their own colours. The colours come from `styles.css`; your own `style`, `toastOptions` and `!` classes still win. An explicit `theme` prop now only changes `richColors` and `invert` toasts, not the plain card.

`WeekCalendarView`'s "N events continue" strip stays vertical in WebKit builds that keep buttons horizontal.
