---
'@crawfordyoung/ui': minor
---

Contrast and token fixes (#649). Light `--success-text`, `--warning-text` and `--muted-foreground`
are darker so they pass AA on their tints; CarsickYak `--destructive-text` passes AA on raised
surfaces. New tokens: `--destructive-hover` (replaces the faded destructive hover on `Button` and
`Badge`), `--event-*` and `--event-foreground` (calendar chips, same colours as before), `--overlay`
(dialog and sheet scrim) and `--switch-thumb`. `DatePicker`, `ErrorPage`, the `Button` link variant
and the week view's current-time label use AA text colours; `ActionConfirmCard`, `TokenChip`,
`LeaderboardTable`, `StreakBadge` and `PointBadge` use theme tokens instead of fixed palette
classes; the `ChatFab` shadow is neutral.

Changed looks: `LeaderboardTable` ranks 1 and 3 share one amber and rank 2 is the foreground colour;
the "goal" label in `ActionConfirmCard` keeps its purple tint with foreground text; the
`StreakBadge` flame is amber instead of orange; outside days in the calendar are muted instead of
faded, and a selected outside day is full strength. If you re-themed only `--destructive`, set
`--destructive-hover` too, or the hover stays the default red. If you re-themed Tailwind's own palette (for example
`--color-blue-600`) to recolour calendar events, override `--event-blue` and its siblings instead.
