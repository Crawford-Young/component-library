# @crawfordyoung/ui

Production-quality React component library built on [Radix UI](https://radix-ui.com) primitives with [Tailwind CSS](https://tailwindcss.com) and [CVA](https://cva.style). Dark-mode-first, fully accessible, 100% test coverage.

![npm version](https://img.shields.io/npm/v/@crawfordyoung/ui)
![license](https://img.shields.io/npm/l/@crawfordyoung/ui)

## Components

### Display

| Component        | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ActivityCard`   | Presentational card for tasks / goals / habits — compact spacing, optional actions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `Avatar`         | `AvatarImage`, `AvatarFallback` — sm / md / lg                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `Badge`          | default, secondary, destructive, outline, warning, success, plus the tinted `success-subtle` / `warning-subtle` / `destructive-subtle` / `info-subtle` for badges that repeat down a list (their text is AA on the page background; under 4.5:1 today only in CarsickYak on `surface-raised`: all four in light, info in dark); `asChild` (a badge changes colour on hover only as a link or button)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `Card`           | `Card` (`size`: `default` p-6 / `compact` p-4, flows to header, content and footer), `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `ListRow`        | Compact list row (e.g. in a `PopoverContent`) — `leading` status, label (children), trailing `meta` and `action` slots. `ref` / `className` / props land on the root row, so a hover or current-row background spans the action (current row: `aria-current` on the `asChild` button/link, `has-[[aria-current=true]]:` on the row). Interactive rows: pass a `<button>`/`<a>` via `asChild` (it keeps its own props and becomes the focusable main hit area, with `action` as its sibling, never nested); the default div main is not focusable; `size="touch"` makes the main hit area 96px with larger type; `size="settings"` is a settings row (48px minimum, hairline divider except on the last row of its parent) with a `description` help line under the label (`aria-describedby` on an `asChild` main; `descriptionId` lets an `action` Switch/Select describe itself with it) |
| `FeedEventRow`   | One feed event on `ListRow`: `icon`, `name`, `detail`, relative age from `timestamp` (`Date` or ISO) in a `<time dateTime>`; compact age shown and refreshed every second but `aria-hidden`, fixed local time ("at 2:03 PM") as sr-only text so ages are never re-announced; both filled in on the client (SSR-stable); `size="touch"`, `action`, `asChild` as on `ListRow`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `LiveFeed`       | Scrolling `role="log"` of live items, newest at the bottom: follows new items (instant jump) while at the end; scrolling up stops it and shows a "Back to live" pill (`backToLiveLabel`, `size="touch"`) that scrolls back (smooth unless `prefers-reduced-motion`), resumes and focuses the log. `ref` / `className` / props on the frame, `aria-label` / `aria-labelledby` name the log (default "Live feed"); new items are announced (`aria-relevant="additions"`), ages are not re-announced; `viewportProps` (onto the log), `threshold`, `onFollowChange`                                                                                                                                                                                                                                                                                                                           |
| `FeedbackWidget` | Owner-only "Report" button + dialog (title, description, expected vs actual, screenshot via `html-to-image`, redacted fetch/XHR and console capture); `onSubmit(report)`, `buildSha`, `renderTrigger(ctx)`, `capture`, `captureScreenshot`, `screenshotScope`, `defaultOpen`, `defaultValues`; server half is `@crawfordyoung/ui/feedback-server` (see Feedback widget below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `Separator`      | Horizontal and vertical orientations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `BorderTrace`    | Standalone pending indicator — CSS border-stroke trace, `size` xs/sm/md/lg, `shape` square/circle, `appearDelayMs` (default 150, `0` disables); `resolved` + `onResolveComplete` play the completion gesture                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `BrandSplash`    | App intro / first-paint animation — wordmark split + signal, optional quote, `onComplete`; `handoffName` + `exit="external"` for the splash → app morph                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `Skeleton`       | Loading placeholder — `variant` prop: `shimmer` (default) or `pulse` escape hatch                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `Spinner`        | **Deprecated, removed in the next major** — use `BorderTrace` (see [Replacing `Spinner`](#replacing-spinner)). sm / md / lg, `role="status"` + `aria-label`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `SplitText`      | Staggered per-character text reveal — brand cadence (`STAGGER.charMs`), `delayMs` offset, reduced-motion renders plain text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `StreakBadge`    | Inline streak pill (flame icon + count), built on `Badge`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `TraceBorder`    | Wraps a control (e.g. `Button`) to trace its border while `active` — pending state for actions, `appearDelayMs` (default 150, `0` disables); `resolved` + `onResolveComplete` play the completion gesture                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### Inputs

| Component           | Notes                                                                                                                                                                                                                                                                             |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`            | 6 variants × 6 sizes (incl. 28px `xs` for in-row actions, 96px `touch`; `default` / `sm` / `xs` / `icon` reach a 44px minimum on coarse pointers), `asChild` via Radix Slot                                                                                                       |
| `Checkbox`          | Controlled and uncontrolled                                                                                                                                                                                                                                                       |
| `ChoiceCard`        | One option of a set as a card, inside a `RadioGroup`: `title`, `description`, `icon` slots; selected = 2px accent border, light tint and a check, so it never competes with a primary `Button`; no layout shift                                                                   |
| `ColorSwatchPicker` | Color swatch grid for `CalendarEventColor` — aria-pressed group, `size` (`sm` / `md`), full palette exported as `EVENT_COLORS`; `id` lands on the group                                                                                                                           |
| `CopyButton`        | A `Button` that copies `value`: shows "Copied" or "Copy failed" for two seconds and announces it, with a steady accessible name; `onCopyResult`, `copiedLabel` / `failedLabel`, `size="icon"` for an icon only                                                                    |
| `DatePicker`        | Popover + react-day-picker v9 — `renderTrigger` custom trigger slot, `calendarClassNames`/`calendarComponents` pass-through; opens on the month of `value` (range: `value.from`), else today's; `defaultMonth` wins over both                                                     |
| `Input`             | Forwarded ref, fully accessible                                                                                                                                                                                                                                                   |
| `MagneticButton`    | `Button` with magnetic cursor pull (≤8px, `SPRING_MAGNETIC`) — hero CTAs on cinematic surfaces only; falls back to plain `Button` on touch / reduced motion                                                                                                                       |
| `RadioGroup`        | `RadioGroup`, `RadioGroupItem`                                                                                                                                                                                                                                                    |
| `Select`            | `Select`, `SelectContent`, `SelectItem`, `SelectTrigger`, `SelectValue`                                                                                                                                                                                                           |
| `Slider`            | Single value, forwarded ref                                                                                                                                                                                                                                                       |
| `Switch`            | Controlled and uncontrolled                                                                                                                                                                                                                                                       |
| `TaskTimeFields`    | Date + start/end time; `use24h` toggles 12h/24h display; `aria-labelledby` makes the wrapper a named group; `aria-invalid` / `aria-describedby` go to both time inputs, or to one with `invalidField` (`start` / `end`)                                                           |
| `TimeInput`         | Scroll-spinner time field — `size` (`sm` / `md` / `compact`: ~40px narrower, for a phone column where `sm` overflows; buttons stay 24px wide, 44px tall on touch), `use24h` AM/PM toggle                                                                                          |
| `Textarea`          | Forwarded ref, resizable                                                                                                                                                                                                                                                          |
| `ThemeToggle`       | Light / dark icon button, controlled by `theme` / `onThemeChange` (next-themes: `<ThemeToggle theme={resolvedTheme} onThemeChange={setTheme} />`); server-renderable with no layout shift, 44px on coarse pointers, tooltip included, no provider needed (`tooltipSide` moves it) |
| `Toggle`            | default / outline × sm / md / lg / touch (icon over label); on = `accent-subtle` tint, `accent-text` and an `accent` border, never a solid accent fill                                                                                                                            |
| `ToggleGroup`       | single (`radiogroup`) / multiple (`toolbar`), `touch` size, vertical rail; items look like `Toggle`; `disallowDeselect` (single only) makes pressing the selected item do nothing, so a selection is never cleared                                                                |

### Form

| Component   | Notes                                                            |
| ----------- | ---------------------------------------------------------------- |
| `FormField` | Compound: `FormField`, `FormLabel`, `FormControl`, `FormMessage` |
| `Label`     | Wraps `@radix-ui/react-label`                                    |

### Overlays

| Component       | Notes                                                                                                                                                                                                                                                                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AlertDialog`   | `AlertDialog`, `AlertDialogContent`, `AlertDialogAction`, `AlertDialogCancel`                                                                                                                                                                                                                                                                               |
| `ChatFab`       | Floating assistant button; `bottomOffset` lifts it above a sticky bottom bar (+ safe-area inset)                                                                                                                                                                                                                                                            |
| `ConfirmDialog` | One question, one action, built on `AlertDialog`: `title` / `description` / `confirmLabel`, `tone` default / destructive (it defaults to `default`: pass `tone="destructive"` when it deletes), `trigger` or `open` + `onOpenChange`; an async `onConfirm` holds it open (`pendingLabel`) and a rejection keeps it open, so report the error in `onConfirm` |
| `Dialog`        | `Dialog`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`                                                                                                                                                                                                                                                               |
| `FormDialog`    | Composed form-dialog shell — title/description header, scrollable form body (children), Cancel/Save footer wired via `formId`; `footer` render-prop receives `FormDialogFooterContext`; `isPending`, `submitDisabled`, `size`                                                                                                                               |
| `Popover`       | `Popover`, `PopoverContent`, `PopoverTrigger`                                                                                                                                                                                                                                                                                                               |
| `Sheet`         | `Sheet`, `SheetContent` — side: top / right / bottom / left                                                                                                                                                                                                                                                                                                 |
| `Toast`         | Sonner wrapper themed to design tokens                                                                                                                                                                                                                                                                                                                      |
| `Tooltip`       | `Tooltip`, `TooltipContent`, `TooltipProvider`, `TooltipTrigger`                                                                                                                                                                                                                                                                                            |

### Navigation

| Component        | Notes                                                                                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Breadcrumb`     | `Breadcrumb`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbSeparator`                                                                                                                                                        |
| `MobileNav`      | Site header menu for phones: `MobileNav`, `MobileNavTrigger`, `MobileNavContent` (`title`, `actions`), `MobileNavItem` (`isActive`, `asChild`), `MobileNavClose` for a brand link; see [Phone header menu](#phone-header-menu) |
| `NavigationMenu` | Full Radix NavigationMenu with link/dropdown items                                                                                                                                                                             |
| `Pagination`     | Semantic nav with `PaginationLink`, `PaginationPrevious`, `PaginationNext`                                                                                                                                                     |
| `Tabs`           | `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`                                                                                                                                                                               |

### Disclosure

| Component     | Notes                                                     |
| ------------- | --------------------------------------------------------- |
| `Accordion`   | single / multiple, animated                               |
| `Collapsible` | `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` |

### Menus

| Component      | Notes                                                                   |
| -------------- | ----------------------------------------------------------------------- |
| `Command`      | `Command`, `CommandInput`, `CommandList`, `CommandItem`, `CommandGroup` |
| `Combobox`     | Popover + Command pattern — `renderOption` custom option rendering slot |
| `ContextMenu`  | Full Radix ContextMenu                                                  |
| `DropdownMenu` | Full Radix DropdownMenu                                                 |

### Data

| Component          | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ChartLegend`      | Swatch + label legend list (`items`: `key`, `label`, `color` 1..6 = `--chart-n`, same as `InlineStackedBar`), as used by the chart components                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `DataTable`        | TanStack Table wrapper — keyboard-operable sorting (header button + `aria-sort`), pagination; tree rows via `getSubRows` (`expanded` / `onExpandedChange` / `defaultExpanded`, `getRowLabel`, `getRowId` for stable ids, expand-all toggle, sorting within siblings); column `meta` (`DataTableColumnMeta`): `pinned: 'left'` sticky first column (opaque, over the surface in `--panel-surface`, which `Card`, `EmptyPanel`, `HeroCard`, `ChatPanel`, `Dialog`, `AlertDialog`, `Sheet`, `Popover` and `HoverCard` set; set it on a panel of your own whose background is not the page's, and back to `var(--background)` where you put `bg-background` on or inside one of them), `align: 'right'` (numbers: header, sort button and cells right, `tabular-nums`), `className` per column |
| `DayTimeline`      | One row per day, spans by consumer-defined `kinds` (`key` / `label` / `lane`, colors cycle `--chart-1..6`) on a 24 h axis, marks, legend; `role="img"` + sr-only table                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `FilterChip`       | Pill toggle button (`label`, `isSelected`, `onClick`) with `aria-pressed`; selected fills with accent                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `InlineStackedBar` | 8px rounded bar split by share (`segments` of `{ key, label, value, color: 1..6 }`, `format`, `name`, `label` line); `role="img"` + hover title                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `Sparkbars`        | ~20px inline bar strip per row (`values`, `labels`, `format`, `name`); heights scale to the row max, zero is a muted stub; `role="img"` + hover title                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Sparkline`        | Small inline SVG line for a cell or list row (`values`, required `label`, `color` 1..6 or `'current'` for the text colour; `className` sizes it), scaled to its own min and max; missing values are gaps, a lone value is a dot; `role="img"`; no recharts                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `StackedBarChart`  | Recharts stacked bars by series (`data`, `xKey`, `xLabel`, `series`, `format`, `xFormat`, `emptyMessage`, `plotClassName`), colored by `--chart-1..6`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `StatTile`         | `dl` KPI tile — `label`, `value`, `delta` (`change` + `goodWhen` + `label` → good/bad/flat tone), `hint`, `unavailable`, `muted`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `Table`            | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`; a one-line row is 48px, cells and heads have 12px side padding (`className="p-4"` on cells and `"px-4"` on heads restores the roomier look; `h-10` or `h-auto` on cells makes rows shorter)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `TrendChart`       | Recharts lines by series, categorical x (`data`, `xKey`, `series`, `format`, `xFormat`, optional muted `background` bars, `references` target lines `{ label, value }` and bands `{ label, from, to }` that extend the axis, `yDomain="data"` to fit the axis to narrow-range values instead of always including zero); missing values are gaps; named `role="group"` + sr-only table                                                                                                                                                                                                                                                                                                                                                                                                      |

### Calendar

| Component              | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WeekCalendarView`     | Full week grid — drag move/resize/create (slop threshold), undo, `use24h`, `dayWindows` per-day visible windows with sleep-zone shading (visual only: a drag-create starting in sleep hours creates like anywhere else), complete-toggle passthrough, `onWeekChange` nav callback (fires on week change, Sunday local-ISO payload), `resyncToken` (re-seeds internal events from `events` prop on identity change, deferred mid-drag), `createActivityOptions` + `onCreateActivityRequest` activity picker in the drag-create popover, `onEventEditActivity` chip "Edit activity" bridge, `createRequest`/`onCreateRequestDismiss` controlled create-popover reopen with an activity preselected (exports `CreateRequest`, `EventCreateDraftSeed`), `onCreateMoreOptions(draft)` + `createMoreOptionsLabel` "More options" button in the create popover that closes it and hands the slot and everything typed so far to the app's own form (exports `EventCreateMoreOptionsPayload`), `onEventDuplicate` renders a chip popover "Duplicate" action. `recurrenceDays`/`recurrenceFrequency`/`recurrenceCount`/`seriesDays`/`streak` display fan-out is `@deprecated` but still functional when present on `CalendarEvent`; recurrence creation/editing UI was removed in wave 3L; `dayCount` (1-7) Day / 4-day views, `weekAlign="date"` (a 7-day week that starts on the anchor date instead of its Sunday; nav steps 7 days, `onWeekChange` still emits the first day's Sunday), `date` / `onDateChange`, swipe days, plain drag creates one day (Shift+drag many), multi-select + `selectionToolbar` (Ctrl/Cmd+click, or on touch a long press, then a tap on each other timed event); on touch, hold then drag an event to move it or an edge to resize it, `confirmLockedChange`, `hoverShrinkCreate` (mouse/pen hover on a chip's right edge shrinks it to 70% so the freed area takes a drag-create; default off), `onExpandedDayChange(date \| null)` (reports the header-expanded day: click, clear, nav select, resets), `expandedDate` (`YYYY-MM-DD`: at `dayCount` 7 and 3 that day's column is about 2x the others, none below 40px; headers and all-day row stay aligned); `fixedWindow` (the grid is exactly `hourStart`..`hourStart + hourCount`, which apply to read-only views and any `dayCount` too; or the `dayWindows` union: events never grow it, one crossing an edge is drawn clipped with a square cut edge and no resize strip there, one wholly outside is not drawn but counted in a marker above or below the grid on its day, "N while asleep" where that side is sleep (else "N outside hours"; words drop to sr-only in a narrow column), that opens a list of those events as chips with their own popover actions; default off); overlap layout: a long event keeps its full width; an event starting inside it is drawn on top (later starts on top), and only events starting within 30 minutes of each other share columns; each event is held to a width floor of a quarter of the column (1/n where more than four drawn spans overlap at once); an overlay never covers the leftmost sixth of an event it overlaps, where the title starts, and enters its left third only when held at its width floor; chips are at least 15 minutes tall, events under 30 minutes render one line (the title, then the start time only where the whole title fits beside it), and the on-chip cluster shows on hover/focus only on chips with room for it beside the title (never on chips under 30 min); otherwise actions go through the popover (a fixed event's lock shows at rest; touch reaches complete / lock through the popover's 44px buttons). A multi-day event draws a thin strip down each middle day; once four or more share a day, that day shows one "N events continue" strip that opens a list of them, each item opening the event's usual popover. On phones, a popover from a chip or strip taller than the screen opens over it, inside the viewport. `onEventClick(piece, info)` gets `CalendarEventClickInfo` (`source` = the stored event, `occurrence` = the whole occurrence behind an overflow or `:recur:` piece, `isOverflow`, `isRecurrence`), and all-day chips call it too (as buttons; inert without it); a resize writes the moved edge as a `toISOString()` instant |
| `MonthCalendarView`    | Month grid with per-day event pills, `+N more` popover, multi-select, `confirmLockedChange`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `MiniMonth`            | Compact month picker with range highlight and marked dates; `size="touch"`, `renderHeader` slot, `MiniMonthSelectHeader` preset, `miniMonthYearOptions`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `CalendarViewSwitcher` | Day / 4-day / Week / Month toggle                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `CalendarEventChip`    | Event chip — optional one-line `subtitle` on the event (drawn where a whole line fits, always in the popover), edit/delete popover, drag handles, `use24h` time display, inline streak count (`streak`), one-click complete circle (`completable` + `onToggleComplete`), `completed` styling, `onEditActivity` "Edit activity" action (shown only when `event.activityId` is set), `onDuplicate` renders a "Duplicate" action (no `activityId` requirement), `lockLabel` / `unlockLabel` / `lockedLabel` (default `locked`, the word a locked event's accessible name carries; `WeekCalendarView` passes all three to its chips)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**Custom event colours (#277).** `CalendarEvent.colorHex` takes any `#rgb` / `#rrggbb` colour (e.g. an imported calendar's own colour) and wins over `color` when valid. Supply only the background: the text colour is chosen automatically, black or white, whichever has the higher contrast on it, and one of the two always reaches at least 4.5:1. An invalid value is ignored and the event falls back to `color`. It paints `WeekCalendarView`'s timed chips, all-day row and drag ghosts, and `MonthCalendarView`'s pills. A custom chip draws its focus rings inset in its text colour. A named colour replaces a custom one: a swatch picked in the chip's edit form (no swatch is preselected while `colorHex` shows), or an `editSelected` patch with `color` and no `colorHex`, emits the event with `colorHex: undefined`, explicitly, so a consumer merging the change drops it too. `ColorSwatchPicker`'s `value` is optional; absent, no swatch is selected.

### Layout

| Component             | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AppShell`            | Sidebar + top bar + scrolling main; optional `bottomNav` slot swaps the rail for a phone tab bar below `md` (see [Phone bottom navigation](#phone-bottom-navigation))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `AspectRatio`         | Wraps `@radix-ui/react-aspect-ratio`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `BottomNav`           | Phone tab bar: `BottomNav` (fixed bottom `<nav>`, 64px + bottom safe-area inset, hidden at `md`+) and `BottomNavItem` (icon over label, ≥44px, `isActive` → `aria-current="page"`, `asChild` for a framework Link or button); up to 5 items                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `EmptyPanel`          | Empty state in a bordered `bg-surface` panel: `message`, `description`, `icon` (24px at most), `action` slot; `size` `panel` (default) / `compact`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `EmptyState`          | Unframed empty state for a whole page or section: `message`, `icon`, `ctaLabel` + `onCtaClick` or `renderCta`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `ResizablePanelGroup` | `ResizablePanelGroup`, `ResizablePanel`, `ResizableHandle` (`withHandle`) over `react-resizable-panels`; keyboard-resizable, collapsible via `panelRef`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `ScrollArea`          | `ScrollArea`, `ScrollBar`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `Sidebar`             | Collapsible app sidebar shell — `header` slot, context-driven collapse; controlled via `collapsed`/`onCollapsedChange`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `SidebarBrand`        | Logo + title header for `Sidebar`; `handoffName` receives the splash → app morph landing                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `StickyActionBar`     | Bottom action area for forms and pages (Save / Cancel, Start): `position: sticky; bottom: 0` in its scroll container, `bg-background` with a top border, right-aligned row of the consumer's buttons, bottom padding `max(0.75rem, env(safe-area-inset-bottom))` so it clears the home indicator, side padding `max(1rem, env(safe-area-inset-left/right))` for landscape notches. Needs `viewport-fit=cover` for a non-zero inset (Next: `export const viewport = { viewportFit: 'cover' }`). Actions wrap onto more rows when they do not fit (`flex-wrap`). Set `scroll-padding-bottom` on the scroll container (or on `html` when the window scrolls) to the bar's rendered height (bottom padding at its 0.75rem floor) plus `env(safe-area-inset-bottom)`, so a focused field is not left behind the bar (WCAG 2.4.11): 65px with default buttons and a fine pointer, 69px on a coarse one where Button gets `min-h-11` (`scroll-pb-[calc(4.5rem+env(safe-area-inset-bottom))]` covers both), 121px with `size="touch"` buttons (`scroll-pb-[calc(7.75rem+env(safe-area-inset-bottom))]`); a wrapped row is taller, so measure it. With content shorter than the viewport, pin it with a `min-h-dvh flex flex-col` parent and `mt-auto` on the bar; an `overflow-hidden` ancestor, or a parent no taller than the bar, stops it sticking. `ChatFab` (fixed, `z-30`) sits above the bar's `z-10`: pass it `bottomOffset="3.75rem"` (the bar's height without its bottom padding; ChatFab adds the inset itself) to keep it clear. `ref` / `className` / div props pass through. Replaces app-side safe-area shims |

### Motion

| Component       | Notes                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------- |
| `ProgressLine`  | Cinematic progress bar (Loading Pattern 2) — CSS-transition driven, brand easing            |
| `ScrollReveal`  | Scroll choreography Layer 1 — IntersectionObserver + framer-motion, respects reduced-motion |
| `StaggerReveal` | Staggered arrival Pattern 5 — wraps children in sequenced entrance animations               |

### Feedback

| Component            | Notes                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| `Alert`              | `Alert`, `AlertTitle`, `AlertDescription` — default / destructive                                         |
| `ErrorBoundary`      | Class boundary for render errors — `fallback` node or render-prop, `onError` callback                     |
| `ErrorPage`          | Full-page error state — 404/500 defaults, custom title/description, `action` slot                         |
| `Progress`           | Animated progress bar; `size` sm / default / lg, `tone` default / warning                                 |
| `RouteErrorFallback` | Next.js `error.tsx` fallback — `ErrorPage` + retry `Button` wired to `reset`, optional `digest` reference |

### AI / Tokens

| Component   | Notes                                          |
| ----------- | ---------------------------------------------- |
| `TokenChip` | Token balance chip with normal/low/zero states |
| `TokenCost` | Inline AI cost estimate chip                   |

### Agents

| Component       | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ContextGauge`  | `role="meter"` context bar; tone ok / warn / danger from `nudgeAt` / `hardStopAt` (`contextGaugeTone`); `label` slot; `sm` / `md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `AgentNodeCard` | Canvas node button — status dot, `name`, `state` (working / needs-you / idle / done), `detail`, `ContextGauge`; `selected` (`aria-pressed`), `dimmed`; `lane`, `charge`, `cost` slots; `AgentNodeCharge` chip (charge source as sr-only text); no graph-library dependency                                                                                                                                                                                                                                                                                                                                                                                       |
| `AgentNodeRing` | Circular canvas node button — `ContextGauge`-style ring around a state disc, `name`, `state` (working / needs-you / idle / done), `stateLabel`, `charge` / `cost` detail; `context` with `nudgeAt` / `hardStopAt` set the ring tone via `contextGaugeTone`; sizes `root` / `default` / dense dot; `selected` (`aria-pressed`); `haloWidth` keeps the needs-you halo visible on a zoomed-out canvas; `interactive={false}` renders the same look as a non-focusable `<div>` for a node with nothing to open (a `group` named by `name`). A dense dot answers to 24px around it, 44px on touch, with no layout cost; keep centres that far apart for whole targets |
| `Transcript`    | Claude Code-style console `<ol>` — `TranscriptUserTurn`, `TranscriptText`, `TranscriptNote`, `TranscriptThinking`, `TranscriptToolCall`, `TranscriptTodos`/`TranscriptTodo`, `TranscriptPermission`/`…Choice`; `timestamp` slot on every part                                                                                                                                                                                                                                                                                                                                                                                                                    |

## Installation

```bash
pnpm add @crawfordyoung/ui
```

Peer dependencies:

```bash
pnpm add react react-dom tailwindcss
```

Tailwind `^4` (with `@tailwindcss/postcss` or `@tailwindcss/vite`). Tailwind 3 is not supported from 0.54.0: see [Tailwind 4 migration](#tailwind-4-migration).

Some components require additional peer deps:

| Component                                                      | Extra peer dep              |
| -------------------------------------------------------------- | --------------------------- |
| `DatePicker`                                                   | `react-day-picker date-fns` |
| `Toast`                                                        | `sonner`                    |
| `Command`, `Combobox`                                          | `cmdk`                      |
| `ScrollReveal`, `StaggerReveal`, `SplitText`, `MagneticButton` | `framer-motion`             |

## Setup

### 1. Import styles

In your global CSS entry point, after `tailwindcss` (step 2 shows the whole file):

```css
@import '@crawfordyoung/ui/styles.css';
```

Importing it from your root layout (`import '@crawfordyoung/ui/styles.css'`) works too. The reset and `body` defaults sit in the `base` cascade layer, so your own utilities (e.g. a `border-*` colour) always win over them, in either import order relative to `tailwindcss`. Uncoloured borders default to `--border`.

#### Optional brand themes

Theme presets re-map the semantic tokens under a scoping class. Import the theme css after the base styles and put the scoping class on `<html>` (it composes with next-themes' `dark` class):

```ts
import '@crawfordyoung/ui/styles.css'
import '@crawfordyoung/ui/themes/carsickyak.css'
```

```html
<html class="theme-carsickyak"></html>
```

Available themes: `carsickyak` (ember primary, pine secondary, linen/steel grounds — light-first).

### 2. Add the Tailwind preset

`cyUIPreset` is a JavaScript preset (it maps the tokens to utilities and adds `tailwindcss-animate`), loaded through `@config`:

```ts
// tailwind.config.ts
import { cyUIPreset } from '@crawfordyoung/ui/tailwind'
import type { Config } from 'tailwindcss'

export default { presets: [cyUIPreset] } satisfies Config
```

```css
/* app/globals.css: paths are relative to this file */
@import 'tailwindcss';
@config '../tailwind.config.ts';
/* Required: Tailwind skips node_modules, so name the package's dist for it to scan. */
@source '../node_modules/@crawfordyoung/ui/dist';
@import '@crawfordyoung/ui/styles.css';
```

```js
// postcss.config.mjs
export default { plugins: { '@tailwindcss/postcss': {} } }
```

**Load the preset; don't copy its colours by hand.** Tailwind emits no CSS for a colour it doesn't know and reports no error, so a hand-copied map silently loses every token a later version adds (0.57.0 added `event.*`, `overlay`, `switch-thumb` and `destructive.hover`: without them, dialog scrims, switch thumbs, calendar chips and the destructive hover lose their colour). If you can't load the whole preset, spread `cyUIPreset.theme?.extend?.colors` into your own `theme.extend.colors`; the radii, fonts, durations and animations then stay yours to copy. Either way `styles.css` must be imported, because it defines the variables those colours read.

A CSS-first app that doesn't load the preset also has no `animate-in` / `fade-in-0` / `slide-in-from-*` utilities, so menus, dialogs and popovers open without their fade. Load the preset, or add [`tw-animate-css`](https://github.com/Wombosvideo/tw-animate-css) (`@import 'tw-animate-css';` after `tailwindcss`), which defines the same classes.

### Tailwind 4 migration

From 0.54.0 the library compiles with, and is tested against, Tailwind 4 only. Coming from a Tailwind 3 setup:

1. `pnpm add -D tailwindcss@^4 @tailwindcss/postcss`, swap `tailwindcss` + `autoprefixer` in your PostCSS config for `@tailwindcss/postcss`, and replace the `@tailwind base; @tailwind components; @tailwind utilities;` lines with `@import 'tailwindcss';`.
2. Keep `cyUIPreset` in `tailwind.config.ts` and load that file with `@config`; drop its `content` array in favour of `@source` lines (your own files are found automatically, the package's `dist` is not).
3. `@import '@crawfordyoung/ui/styles.css';` after `tailwindcss` (or keep the JS import).
4. Your own classes follow Tailwind's [upgrade guide](https://tailwindcss.com/docs/upgrade-guide) (`npx @tailwindcss/upgrade` does most of it). The library's own classes are already renamed (`shadow-sm` → `shadow-xs`, `backdrop-blur-sm` → `backdrop-blur-xs`, `rounded-[--radius]` → `rounded-(--radius)`, stacked variants read left to right) and render as they did under Tailwind 3.

What changes for consumers: buttons take Tailwind 4 preflight's `cursor: default`, Tailwind's default palette is oklch (the library's tokens are unchanged `rgb(var(--token))`), and `cn` uses `tailwind-merge` 3, which also merges the preset's `duration-{instant,fast,base,slow,hero}`, `ease-{out,in-out,exit}` and `animate-*` keys. Hover styles apply only on devices that can hover (`@media (hover: hover)`), `Dialog` / `AlertDialog` zoom in already centred, and a `space-y-*` in `FormField`'s `className` no longer replaces its default gap (use `[&>:not([hidden])~:not([hidden])]:mt-N`).

### 3. Use components

```tsx
import {
  Button,
  Badge,
  BorderTrace,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@crawfordyoung/ui'

export default function Page() {
  return (
    <div>
      <Button variant="default" size="lg">
        Get started
      </Button>
      <Badge variant="secondary">Beta</Badge>
      <BorderTrace size="md" shape="circle" label="Loading…" />
    </div>
  )
}
```

## Design tokens

All colors are CSS custom properties mapped to Tailwind utilities via the preset. Override them in your global CSS:

```css
:root {
  --background: 255 255 255; /* R G B */
}

.dark {
  --background: 9 9 11;
}
```

A brand accent is a set of tokens, not `--accent` alone. The others are not derived from it, so the
ones you leave out stay the default green: a primary `Button` turns green on hover, and a checked
`Checkbox` keeps a green edge. Set them together, in both themes:

```css
:root {
  --accent: 37 99 235; /* solid fill: primary Button, Badge, checked Checkbox */
  --accent-foreground: 255 255 255; /* text on it, hovered or not */
  --accent-hover: 29 78 216; /* that fill, hovered */
  --accent-hover-foreground: 255 255 255; /* same as --accent-foreground */
  --accent-text: 29 78 216; /* accent as text and icons, and the edge of a checked control */
  --accent-subtle: 219 234 254; /* tint: a Toggle that is on, a chosen ChoiceCard */
  --accent-subtle-foreground: 30 64 175; /* text on the tint */
  --ring: 37 99 235; /* focus ring */
}

.dark {
  --accent: 96 165 250;
  --accent-foreground: 0 0 0;
  --accent-hover: 147 197 253;
  --accent-hover-foreground: 0 0 0;
  --accent-text: 96 165 250;
  --accent-subtle: 23 37 84;
  --accent-subtle-foreground: 191 219 254;
  --ring: 96 165 250;
}
```

Keep `--accent-foreground` at 4.5:1 on both `--accent` and `--accent-hover`, `--accent-text` at 4.5:1
on the page, and `--ring` at 3:1 on it. If your own classes use `accent-active`, set `--accent-active`
and `--accent-active-foreground` too.

See [`src/styles/tokens.css`](src/styles/tokens.css) for the full token list.

Besides the page, text, accent, feedback and chart tokens: `--destructive-hover` is the solid hover
fill of destructive buttons and badges; `--event-<name>` and `--event-foreground` colour the calendar
event chips (the names match `CalendarEvent.color`); `--overlay` is the dialog and sheet scrim (used
at 60%); `--switch-thumb` is the `Switch` thumb.

### Fonts

`--font-sans`, `--font-serif` and `--font-mono` are defaults: set them and yours win, in any import order and with any theme. With `next/font`, use those names as the `variable` and put the class on `<html>`:

```tsx
const sans = Inter({ subsets: ['latin'], variable: '--font-sans' })
const serif = Lora({ subsets: ['latin'], variable: '--font-serif' })

<html className={`${sans.variable} ${serif.variable}`}>
```

Body text reads `--font-sans` directly, so a font set only through `fontFamily` in your Tailwind config reaches the `font-sans` class but not body text. If you name the `next/font` variables differently and map them with `@theme inline`, the class has to be on `<html>`, not `<body>`.

## Motion tokens

Motion design tokens are exported as typed constants from `@crawfordyoung/ui` and mirrored as CSS vars in `styles.css`.

### JS / Framer Motion constants

```ts
import {
  MOTION,            // durations in ms: instant(100) fast(150) base(250) slow(400) hero(600)
  EASE,              // Framer Motion cubic-bezier arrays — spread required: ease: [...EASE.out]
  EASE_CSS,          // CSS cubic-bezier strings for raw style props
  STAGGER,           // stagger timing: wordMs(30) cardMs(40) charMs(28) capItems(5)
  SPRING_MAGNETIC,   // spring config: stiffness(300) damping(25)
  SHIMMER_PERIOD_MS, // Skeleton shimmer period (1500)
} from '@crawfordyoung/ui'

// Framer Motion example — spread EASE arrays because Framer rejects readonly tuples
<motion.div
  animate={{ opacity: 1 }}
  transition={{ duration: MOTION.base / 1000, ease: [...EASE.out] }}
/>
```

### Tailwind utilities (via `cyUIPreset`)

The Tailwind preset maps the CSS vars to utility classes:

| Utility class      | Token              | Value                                   |
| ------------------ | ------------------ | --------------------------------------- |
| `duration-instant` | `--motion-instant` | 100 ms                                  |
| `duration-fast`    | `--motion-fast`    | 150 ms                                  |
| `duration-base`    | `--motion-base`    | 250 ms                                  |
| `duration-slow`    | `--motion-slow`    | 400 ms                                  |
| `duration-hero`    | `--motion-hero`    | 600 ms                                  |
| `ease-out`         | `--ease-out`       | brand curve (shadows Tailwind built-in) |
| `ease-in-out`      | `--ease-in-out`    | brand curve (shadows Tailwind built-in) |
| `ease-exit`        | `--ease-exit`      | brand exit curve                        |

```tsx
<div className="transition-all duration-base ease-out">Animated element</div>
```

### `FOCUS_BANDS`

`FOCUS_BANDS` is the class string behind the calendar and `MiniMonth` focus indicator (two inset bands, plus a transparent outline that forced-colors mode repaints). Add it to your own cells to match, e.g. a custom `MiniMonth` header. Tailwind only emits a class it finds as a literal in a scanned file, and after per-component chunking `dist/index.mjs` no longer holds it, so source the package's `src/`: `@source '../node_modules/@crawfordyoung/ui/src/**/*.{ts,tsx}'` (Tailwind 4) or add that glob to `content` (Tailwind 3).

### Motion primitives

The motion primitives (`ScrollReveal`, `StaggerReveal`, `ProgressLine`) consume these tokens internally and require `framer-motion` as a peer dependency:

```bash
pnpm add framer-motion
```

The `useReducedMotionSafe` hook and pure motion variant builders are also exported from `@crawfordyoung/ui` for composing custom animations against the same token system.

## Phone header menu

`MobileNav` is the menu button of a site header and the full-screen list of links behind it. Both show below `md` (768px) only, so hide the header's own links there with `hidden md:flex`.

```tsx
import {
  MobileNav,
  MobileNavClose,
  MobileNavContent,
  MobileNavItem,
  MobileNavTrigger,
} from '@crawfordyoung/ui'
;<MobileNav>
  <MobileNavTrigger />
  <MobileNavContent
    title={
      <MobileNavClose asChild>
        <Link href="/">Acme</Link>
      </MobileNavClose>
    }
    actions={<ThemeToggle theme={resolvedTheme} onThemeChange={setTheme} />}
  >
    {links.map((link) => (
      <MobileNavItem key={link.href} asChild isActive={pathname === link.href}>
        <Link href={link.href}>{link.label}</Link>
      </MobileNavItem>
    ))}
  </MobileNavContent>
</MobileNav>
```

- Without `asChild` an item is an `<a href>`. The item with `isActive` gets `aria-current="page"`.
- The menu closes on a chosen item (a link, or a button through `asChild`), Escape, the close button, Back or Forward, and when the viewport reaches `md`. A framework `Link` prevents the browser's navigation, and the menu closes all the same. Ctrl, Cmd, Shift, Alt or middle click opens or saves the link elsewhere, so the menu stays open.
- Focus that your app moved, e.g. to the new page's heading in an effect or into a dialog that an item opened, stays there. When that dialog closes, its own `onCloseAutoFocus` has to bring focus back: the item that opened it is gone. Otherwise focus returns to the menu button, also after an item that leaves the reader where they are: a button, a new tab, a download, `mailto:` or a `#hash` without a target. After an in-page `#hash` link Tab goes on from its target, and after a client-side route change from the top of the page. `onCloseAutoFocus` on the content runs first, and `preventDefault()` in it leaves all of this to you.
- The menu covers the header and has its own close button. `title` (default "Menu") is its top row and its name; pass the brand there to keep it in view. A plain link in `title` does not close the menu when a router handles it, so wrap it in `MobileNavClose`: at least 44px, otherwise unstyled, a `<button>` without `asChild`. A name too long for the row ends in an ellipsis; beside an icon, put the name in a `<span className="truncate">`.
- `actions` holds controls beside the close button, such as a theme toggle, outside the title and the `<nav>`.
- `navLabel` names the menu's `<nav>` (default "Main navigation", as in `BottomNav`); `aria-label` on the trigger and `closeLabel` on the content rename the two buttons.
- `open` / `onOpenChange` control it. Opened by a button of your own, without a `MobileNavTrigger`, the menu has nothing to return focus to: do it in `onCloseAutoFocus`, or the keyboard user is left at the top of the page.
- The safe-area insets need `viewport-fit=cover`, as for the bottom navigation below.
- In tests, the default window of jsdom and happy-dom is 1024px wide. Where `matchMedia` exists there, an opened menu closes at once; set the width below 768px first.

## Media queries

`useMatchMedia(query)` tells a component whether a CSS media query matches, live. It is `false` on the server and during hydration, then takes the real value, so markup never mismatches. Prefer a CSS media query for anything CSS can do.

```tsx
const isWide = useMatchMedia('(min-width: 768px)')
```

## Phone bottom navigation

On a phone the sidebar's 56px rail costs a fifth of a 375px screen. Pass a `BottomNav` to `AppShell`'s `bottomNav` slot and, below `md` (768px), the rail is hidden, a tab bar is fixed to the bottom edge (64px plus `env(safe-area-inset-bottom)`), and the main is padded by the same height so its last content scrolls clear of the bar. The shell also takes the dynamic viewport height (`h-dvh`) there, so the bar sits above the phone browser's toolbars. At `md` and up the layout is the same as without `bottomNav`.

```tsx
import { AppShell, BottomNav, BottomNavItem, Sidebar, SidebarItem, TopBar } from '@crawfordyoung/ui'
;<AppShell
  sidebar={<Sidebar>{/* SidebarItems */}</Sidebar>}
  topbar={<TopBar title="Cybond" />}
  bottomNav={
    <BottomNav>
      {items.map((item) => (
        <BottomNavItem
          key={item.href}
          asChild
          icon={item.icon}
          label={item.label}
          isActive={pathname === item.href}
        >
          <Link href={item.href} />
        </BottomNavItem>
      ))}
    </BottomNav>
  }
>
  {children}
</AppShell>
```

- Up to 5 items: each fills an equal share of the bar, icon over label, at least 44px. The current one gets `aria-current="page"` and the accent icon pill. Without `asChild` an item is an `<a href>`; with it, a framework `Link` or a `<button>` (a "More" sheet trigger) takes the item's classes and content.
- The bar is a `<nav>` named "Main navigation" (`aria-label` overrides), the same name as the `Sidebar`'s nav; only one of the two is ever displayed.
- The safe-area insets are 0 unless the page opts in with `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`. With it, the bar extends under the home indicator and pads its items above it; without it the bar is 64px.
- Pairing with `ChatFab`: pass `bottomOffset="4rem"` so the FAB clears the bar. The offset applies at every width while `BottomNav` hides at `md`, so add `className="md:bottom-6"` to drop the lift from `md` up.
- Used without `AppShell`, `BottomNav` still fixes itself to the bottom and hides at `md`; pad the scrolling content yourself with `pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0`.

## Splash → app handoff

`startBrandHandoff` morphs the `BrandSplash` wordmark into its landing slot (e.g. `SidebarBrand`) using the native View Transitions API. Browsers without the API — and reduced-motion users — fall back to an instant swap; the splash's own exit fade covers everything else.

The consumer contract:

1. Same `handoffName` on `BrandSplash` and `SidebarBrand`
2. `exit="external"` on the splash — `startBrandHandoff` owns the exit
3. Name the sidebar side ONLY once the splash is gone (same state update, inside `flushSync`) — two mounted elements sharing a `view-transition-name` make the browser skip the morph

```tsx
import { flushSync } from 'react-dom'
import { BrandSplash, SidebarBrand, startBrandHandoff } from '@crawfordyoung/ui'

const HANDOFF_NAME = 'brand-wordmark'

function App() {
  const [playing, setPlaying] = useState(true)

  const handleComplete = () => {
    // defer past BrandSplash's effect so flushSync is legal
    queueMicrotask(() => {
      void startBrandHandoff(() => {
        flushSync(() => setPlaying(false))
      })
    })
  }

  return (
    <>
      <SidebarBrand
        logo={<Logo />}
        title="Cybond"
        handoffName={playing ? undefined : HANDOFF_NAME}
      />
      {playing && (
        <BrandSplash
          wordmark="Cybond"
          splitIndex={2}
          handoffName={HANDOFF_NAME}
          exit="external"
          onComplete={handleComplete}
        />
      )}
    </>
  )
}
```

Transition timing defaults live in `styles.css` (`::view-transition-*` rules on the `--motion-hero` / `--ease-in-out` tokens) and apply in any browser that supports `view-transition-name`.

## Trace resolve gesture

`BorderTrace` and `TraceBorder` close the loop on success instead of vanishing mid-lap: set `resolved` when the pending work finishes, await `onResolveComplete`, then tear the trace down.

```tsx
const [state, setState] = useState<'idle' | 'pending' | 'resolved'>('idle')

<TraceBorder
  active={state !== 'idle'}
  resolved={state === 'resolved'}
  onResolveComplete={() => setState('idle')}
>
  <Button onClick={async () => {
    setState('pending')
    await save()
    setState('resolved') // trace completes the ring, settles, departs, then fires onResolveComplete
  }}>
    Save
  </Button>
</TraceBorder>
```

Reduced-motion users get a designed still-state equivalent (full ring, brief settle) instead of the animated gesture.

### Replacing `Spinner`

`Spinner` is deprecated and removed in the next major. `BorderTrace` takes over prop by prop:

| `Spinner`                              | `BorderTrace`                                                              |
| -------------------------------------- | -------------------------------------------------------------------------- |
| `size` sm / md / lg (16 / 24 / 32px)   | the same `size` (plus `xs`, a 12px dot)                                    |
| a ring                                 | `shape="circle"` (the default is `square`)                                 |
| `aria-label`, default "Loading"        | `label`, same default; `role="status"` on both                             |
| shown at once                          | `appearDelayMs={0}` (the default waits 150ms, so quick loads show nothing) |
| `className`, `style`, other span props | passed through the same way                                                |
| takes the text colour (`currentColor`) | no equivalent: always the accent. On a filled control use `TraceBorder`    |

## Feedback widget

Owner-only bug reports filed as GitHub issues, with no AI in the path (company-ops#34).

**Client:** `FeedbackWidget` (`onSubmit(report)` required; `buildSha`, `className`, `renderTrigger(ctx)`, `capture`, `captureScreenshot`, `screenshotScope`, `defaultOpen`, `defaultValues`). Call `installFeedbackCapture()` early in a root client component so the last ~50 fetch/XHR calls and console errors/warnings are buffered (credentials and secret query params are redacted; request bodies are never captured, only an error response's body, after redaction). The fetch and XHR patches pass the caller's arguments to the real `fetch` / `open` / `send` / `abort` and never stringify an app's values (a non-string method is recorded as `?`, an object `fetch` input is recorded only from a string `href` or `url`, an XHR URL object only from a string `href`, else left out); a request the capture can't read is sent unrecorded, as is one sent after an `open` or `send` it never saw (a native `open` or `send` saved before install, noticed through the XHR's `loadstart` and `readystatechange` events; an XHR that refuses event listeners is sent unrecorded), and one sent through a patch kept past release after an `open` from before it. Shapes the capture can't see, where a patched `send` is still recorded under the earlier patched `open`'s method and URL: a native `open` of an XHR that is already OPENED and not yet sent (it fires no event), an app listener registered first that stops `loadstart` / `readystatechange` propagation, and an XHR that refuses only those listeners. `XMLHttpRequest.prototype.abort` is patched too, to settle a request already at `DONE` (recording its status and, for an error, its text body) before the native `abort` resets it; an accessor `abort` with a setter is replaced through that setter, one that is read-only or whose getter throws is left alone, and the other patches still apply. If `open` or `send` can't be replaced (a frozen prototype), install throws, as before, after undoing the patches it already applied. While a screenshot is being taken, html-to-image's own requests (marked by reference with a private `fetchRequestInit`, plus its init-less fetches of the page's `@import` and cross-origin stylesheets, read when each fetch is made so a sheet that loads mid-capture is covered too) and the console lines that name a URL it fetched or read (one-string `Resource "<url>" not found` / `Failed to fetch resource: <url>` / URL-naming fetch error warnings, and its stylesheet `console.error` lines) are left out of the buffers; the app's own requests and console lines during the capture are kept (except an init-less fetch of one of those exact stylesheet URLs, or a line in exactly one of those library shapes), and html-to-image's lines still reach the browser console. The screenshot uses `html-to-image`, a dependency loaded lazily on first capture; it covers the visible viewport at `min(devicePixelRatio, 2)`, with inner scrolled containers at their current position (`screenshotScope="page"` captures the whole page body instead). The request marker relies on any fetch wrapper installed after `installFeedbackCapture()` passing `init` through unchanged; one that rebuilds it lets the screenshot's requests into the buffer. Render the widget only for admins. `onSubmit` must settle: the dialog can't be closed while a report is sending, so give your request its own timeout (e.g. `AbortSignal.timeout(30_000)`). Captured error bodies and console lines are redacted whole (up to 150,000 characters, to bound the main-thread cost of each patched `console.warn` / `console.error`; anything past that is dropped unscanned) and then cut to `bodyLimit` (default 2,000, clamped to 7,900 so a line plus its truncation marker fits the server's 8,000-character field limit); captured URLs are cut to 2,000 characters and `data:` URIs reduced to their MIME type and length. Redaction is best-effort defence in depth: it covers credential headers, bearer/GitHub/JWT tokens, long random-looking strings, credential-named query params, JSON keys at any depth (including JSON inside JSON strings and URL-encoded JSON in free text, `+` read as a space, when it decodes as UTF-8), `name: value` prose (quoted or escaped-quoted values included) and credential-named HTML inputs (a value with no closing quote to its line end; an empty or whitespace-only value is kept; a tag may sit in a JSON string when its credential name is single-quoted and every attribute value in unescaped double quotes could be the gap between two JSON strings (`,` `:` `]` or `}` first, then only that punctuation, brackets, whitespace, numbers, `true`, `false` or `null`), and in such a tag a single-quoted value is redacted only up to a double quote inside it, so `<input name='password' value='ab"cdsecret'>` keeps `"cdsecret'`, and a double-quoted value starting, after any whitespace, with `,` `:` `]` or `}` is kept as written; any other tag, such as `<input class="field" name='password' value=",secret">`, has its values redacted whole), but it can miss secrets in other shapes (`session id: x`, `[name, value]` pair arrays), so the issue repo must be private. The `name: value` prose pass runs on the text the earlier passes leave. Where that text parses as JSON as a whole and the prose reading would leave it invalid JSON (for example a quoted or bracketed value running past the closing quote of its JSON string, or a bare scalar after a prose-only credential key, `{"basid":1}`), every JSON string or scalar the prose reading touched, keys included, is replaced whole as `"[redacted]"` (`{"secret '":"x'"}` becomes `{"[redacted]":"[redacted]"}`), as is a credential's JSON array or object value (`{"basid": [1]}` becomes `{"basid": "[redacted]"}`), so the JSON stays valid and hides at least what the prose reading hid. Anywhere else the prose reading is kept as it is. Where the captured text parses as JSON (for URL-encoded JSON, its decoded text) and is still JSON when the hex or base64 pass reaches it, a redacted hex or random-looking run right after an odd run of backslashes ending in a `\n`, `\t`, `\r`, `\b` or `\f` escape keeps that whole run and letter (`"\n[redacted]"`, `"a\\\n[redacted]"`); an even run, or a run before any other letter, is removed with the redacted run, so no escape is left dangling. Captured text that is not JSON keeps no such escape, even where earlier passes leave JSON behind: a backslash there is literal, so the backslashes and the letter after them go with the run. In a JSON document, three more shapes stay valid: a credential header line (`cookie: …`, `authorization: …`) closes its JSON string right after `name: [redacted]` and every later string or scalar on that line becomes `"[redacted]"`; a URL-encoded run that starts on the letter of a JSON escape (`"\nn…%22"`) keeps a one-letter escape before the re-encoded run (a `\u` escape whose digits the redaction took loses its backslash); and a number holding a hex run of 32 or more digits becomes `"[redacted]"` whole, sign, fraction and exponent included.

**Server:** `@crawfordyoung/ui/feedback-server` (node:crypto only, no React). `createFeedbackHandler({ adapter, config })` (`config` is an object or a thunk, read on the first allowed request) returns `(raw, ctx) => Promise<{ issueUrl, issueNumber }>`. It checks `adapter.isAdmin` (404, before the config is touched, so a non-admin gets a bare 404 even when the env is missing), then `adapter.rateLimit` (429), then `adapter.parse` (400; your Zod schema, with the built-in checks still applied), then resolves `config` (a config error is a 500 for admins only). A label-related 422 (a label is missing) retries once without labels; any other 422 answers 502. It commits the screenshot to `assetsBranch` (default `feedback-assets`, created if missing) and files an issue labelled `feedback` + `for:claude-web` with escaped text, the inline screenshot, environment info and collapsible network/console sections. `feedbackErrorResponse(error)` maps failures to a bare 404 or JSON 400/429/502/500.

**Env contract:** `FEEDBACK_GITHUB_APP_ID`, `FEEDBACK_GITHUB_APP_PRIVATE_KEY` (raw PEM, PEM with literal `\n`, or base64 of the PEM), `FEEDBACK_GITHUB_INSTALLATION_ID`, `FEEDBACK_REPO` (`owner/name`), `FEEDBACK_ADMIN_EMAILS` (comma-separated; entries are trimmed and compared case-insensitively, and empty entries such as a trailing comma are ignored). `feedbackConfigFromEnv(process.env)` reads them; `isAdminEmail(email, list)` does the admin check.

**Owner setup:** create a GitHub App with Issues read/write, Contents read/write and Metadata read. Install it on the private feedback repo, generate a private key and set the env vars in each app.

```ts
// app/api/feedback/route.ts
import * as fb from '@crawfordyoung/ui/feedback-server'
import { auth } from '@/auth'
import { feedbackSchema } from '@/lib/feedback-schema' // Zod
import { limiter } from '@/lib/rate-limit'

const handle = fb.createFeedbackHandler({
  adapter: {
    isAdmin: (session: Awaited<ReturnType<typeof auth>>) =>
      fb.isAdminEmail(session?.user?.email, process.env.FEEDBACK_ADMIN_EMAILS),
    rateLimit: (session) => limiter.check(session!.user!.email!),
    parse: (raw) => feedbackSchema.parse(raw),
  },
  config: () => fb.feedbackConfigFromEnv(process.env), // read on first request, not at build
})

export async function POST(req: Request): Promise<Response> {
  try {
    return Response.json(await handle(await req.json().catch(() => null), await auth()))
  } catch (error) {
    return fb.feedbackErrorResponse(error)
  }
}
```

## Known accessibility deviations

| Component          | Case                                                                                                                                                                                                                                                                                                                                                                                                     | Rule                                                                                                                                                                                                                                                                                     | Ruling                                                                                                                                                                                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `WeekCalendarView` | At phone width (day column under 52px), an "N events continue" summary strip beside any event chip in the same day column                                                                                                                                                                                                                                                                                | axe `target-size` (WCAG 2.5.8 spacing exception): axe reports a 19px safe clickable diameter against 24px (the 19.5px-wide summary's 24px circle reaches about 0.25px into the neighbouring chip, which axe may instead report as incomplete); a 43px column can't hold two 24px targets | Accepted by the owner 2026-12-15 ([#464](https://github.com/Crawford-Young/component-library/issues/464)), widened to any chip the same day; no layout change                                                                                                                                          |
| `WeekCalendarView` | At phone width (day column about 43px), a later-starting event chip drawn over an earlier one in the same day column (the #268 overlay layout): at 390px, `MultiDayContinuationNarrow` Conference over Retreat on Monday and `MultiDayContinuationMany` Festival over Hackathon on Wednesday                                                                                                             | axe `target-size` (WCAG 2.5.8 spacing exception): a safe clickable diameter of 0 against 24px, the overlay's 24px circle sitting 12px inside the chip beneath; a 43px column can't hold two 24px targets side by side                                                                    | Accepted by the owner 2026-12-15 ([#475](https://github.com/Crawford-Young/component-library/issues/475)); standing rule: further phone-width misses the narrow column causes are recorded here without asking; tablet width or wider, or a visible layout change, goes to the owner; no layout change |
| `WeekCalendarView` | At phone width (day column about 43px), a narrow event chip at its day column's right edge beside the summary or lone continuation strip at the next day column's left: at 390px, `MultiDayContinuationNarrow` Monday's Conference (11.9px wide) beside Tuesday's "3 events continue" summary, and `MultiDayContinuationMany` Wednesday's Hackathon beside Thursday's "Retreat, continues all day" strip | axe `target-size` (WCAG 2.5.8 spacing exception): a safe clickable diameter of 21.94px (Conference, whose 24px circle reaches about 1px into the summary) and 21.00px (Hackathon) against 24px; both targets are under 24px wide, and the narrow columns set them under 24px apart       | Recorded under the [#475](https://github.com/Crawford-Young/component-library/issues/475) standing rule (owner, 2026-12-15); no layout change                                                                                                                                                          |

The e2e axe `target-size` checks are scoped to the summaries (`tests/e2e/week-calendar-continuation-summary.spec.ts`, `tests/e2e/week-calendar-continuation-phone.spec.ts`), so the chips in these cases are left out of them. `tests/e2e/week-calendar-continuation-phone.spec.ts` measures these cases at 390px as axe does instead, within the `MultiDayContinuationNarrow` and `MultiDayContinuationMany` stories: each chip beside a summary or lone strip in its own day column keeps at least 19px of safe space and reaches at most 0.25px into it, with each story's count of such pairs pinned (#464); the chip pairs under 24px within one day column are exactly the overlaid pairs above, their titles pinned by `toEqual`, each at 0 safe space with the overlay's circle 12px inside the chip beneath; and the target pairs under 24px across neighbouring day columns are exactly the two above, their titles pinned by `toEqual`, each held to its measured safe space and reach.

## Dark mode

All components are designed dark-mode-first. Wrap your app with a `ThemeProvider` (e.g. `next-themes`) and add `class="dark"` to `<html>`. The Tailwind preset uses `darkMode: 'class'`.

## Development

```bash
pnpm install          # install dependencies
just dev              # start Storybook at localhost:6006
just test             # run Vitest (100% coverage enforced)
just e2e              # run Playwright axe accessibility tests
just check            # full CI suite (lint + typecheck + test + e2e)
just build            # build ESM + CJS + .d.ts via tsup
just changeset        # create a new changeset before releasing
```

## Releases

Releases are managed with [Changesets](https://github.com/changesets/changesets).

1. Make your changes on a feature branch
2. Run `just changeset` and describe the change
3. Open a PR — CI must pass
4. On merge to `main`, the release workflow opens a **Version Packages** PR automatically
5. Merging that PR publishes to npm

Publishing uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC): npmjs.com trusts `release.yml` in this repo, so the workflow holds no npm token. The job's `id-token: write` permission lets npm (≥ 11.5.1, from Node 24) exchange a short-lived GitHub OIDC token at publish time, and provenance is attached automatically. `package.json`'s `repository.url` must match this repo exactly, case included, or the publish fails with a 403. The package's publishing access disallows tokens, so a local `npm publish` is not possible.

## CI

GitHub Actions runs on every push to `main` and every PR:

- Lint (ESLint + Prettier)
- Typecheck (`tsc --noEmit`)
- Unit tests with 100% coverage (Vitest + v8)
- Storybook build
- Playwright axe accessibility E2E
- Security audit (`pnpm audit --audit-level=high`)

## License

MIT — Crawford Young
