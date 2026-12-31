# @cy/ui

## 0.64.0

### Minor Changes

- 4bb4f77: `WeekCalendarView`: new optional `onCreateMoreOptions(draft)` adds a "More options" button to the create popover (renamed with `createMoreOptionsLabel`). Pressing it closes the popover, creates nothing, and passes on an `EventCreateMoreOptionsPayload`: the `onEventCreate` fields as typed so far (`title` may be empty) plus `dayCount`. Focus does not return to the grid, so the app's own form keeps it.

  Dragging an event sideways to another day keeps its minutes (9:10 stays 9:10, no longer 9:00). A drag that changes the time still snaps to quarter hours.

## 0.63.1

### Patch Changes

- 55e6350: `WeekCalendarView` faults, and a correction to the 0.63.0 notes:

  - Spring-forward night: a new event whose start or end falls in the skipped hour keeps the length you dragged. 0.63.0 said every create across the skipped hour keeps its length; that was wrong. A range whose start and end both exist keeps those two clock times, so where clocks jump from 2:00 to 3:00, 1:00 AM to 4:00 AM is two real hours that night. A range moved out of the skipped hour late in the day can end after midnight.
  - Touch holds (move, resize, create) keep working after a right-click on a laptop with a touch screen. Before, they could stop until the next ordinary mouse click.
  - A press of any button but the main one (right, middle, a pen's side button) no longer starts a create, a move or a resize.

- 76b8c44: Accessibility fixes for form, data and display components.

  - `NumberInput`: the field can be cleared and retyped. A value outside `min`/`max` is clamped on blur. A stepper at its limit is `aria-disabled` instead of `disabled`, so it keeps focus and stays in the Tab order. A test that expects `toBeDisabled()` there needs to check `aria-disabled` instead.
  - `FormField`: the control gets `aria-describedby` and `aria-invalid` from the description and message. Every description shown is included. The message is announced with `role="alert"`.
  - `DataTable`: the pagination row wraps on narrow screens and with large text.
  - `ScrollReveal`, `StaggerReveal`, `SplitText`: content not yet revealed is printed.
  - Forced colours: legend swatches, `XpBar`, `ContextGauge`, `Sparkbars`, `InlineStackedBar` and `StatusDot` stay visible.
  - `AgentNodeCard`: long content truncates to the parent width.
  - `Switch`, `ResizableHandle`: larger hit areas on touch screens. They look the same. A `ResizableHandle` answers about 12px to each side. A `Switch` answers up to 7px beside it, 4px above and 14px below, like a `Checkbox`, so leave 8px between it and a control before it.
  - `ScrollArea`: the focus outline is visible. `aria-label` or `aria-labelledby` now names the scrolling viewport, which becomes a `region`; a root with its own `role` keeps the name too.
  - `StackedBarChart`, `TrendChart`: the wrapper is no longer `role="img"`; the name is on the focusable chart inside it (`role="application"`). Tests that query these charts by the `img` role need `application`.
  - `ScoreHistory`: the chart is named and has a screen reader data table.

- d51e25e: Overlays and narrow screens at large text:

  - `CommandDialog` stays within the screen height and scrolls only its list.
  - `FormDialog` scrolls as a whole on screens 32rem high or less, so the footer is not clipped.
  - `ChatPanel` moves focus into the panel on open, keeps Tab inside it when `modal`, and returns focus on close.
  - `BottomNavItem` shrinks so every item stays on screen. Long labels truncate.
  - `ActionConfirmCard` announces the result with `role="status"` and keeps focus on it.
  - `PopoverContent` is capped to the room beside the trigger, or half the screen less 2rem if that is more, and scrolls.
  - `PaginationControl` wraps with any pointer. Beside other content in a tight row it can now take two lines; add `shrink-0` to keep it on one. A focused Previous or Next that reaches the end is `aria-disabled`, not `disabled`, until it loses focus.
  - `BrandSplash` wordmark shrinks and wraps on narrow screens (a name of about ten letters can still run a few pixels past the edge), and its accent half uses `--accent-text` for light theme contrast.

## 0.63.0

### Minor Changes

- 14fd528: `CalendarNavBar`: the month and year selects wrap at large text sizes instead of covering each
  other or Next. The selects are at least 24px tall, 44px on touch.

  `DatePicker` and `DateRangePicker`: the calendar stays inside the screen and scrolls when cramped.

  `DayTimeline`: bars, marks and the track stay visible in forced colours.

  `MonthCalendarView`: Ctrl/Cmd+Enter or Space on an event toggles its selection. Day number
  buttons no longer overflow narrow columns.

  `TimeInput`: arrow keys and Home/End step the hour and minute fields. A stepped, refused or
  clamped field shows `value`, and blur or Enter only calls `onChange` for typed text.

  `Combobox`: accepts `id`, `aria-label`, `aria-labelledby`, `aria-describedby`, `aria-invalid`
  and a ref to the trigger. A labelled trigger still announces the chosen value. The list opens on
  the chosen option and marks it "selected". The chosen option's accessible name is now
  "X, selected", so tests matching the exact option name may need a change.

### Patch Changes

- 1a8570c: - `WeekCalendarView`: on touch, hold an event then drag to move it, or hold an edge then drag to
  resize it; a swipe that starts on an event or its edge scrolls. A short event moves from anywhere
  on it, and the hold shows the drag ghost. A second finger landing on the calendar cancels the
  drag and saves nothing; so does a change of the days shown mid-drag, for a mouse or pen too.
  - `WeekCalendarView`: touch drag-create now works on the 7-day week, after a short hold.
  - `WeekCalendarView`: a swipe may start on an event.
  - `WeekCalendarView`: the selection clears when a tap or create ends, not at the press, so the grid
    no longer jumps mid-drag, and a scroll or swipe keeps it.
  - `WeekCalendarView`: a create across the spring-forward hour keeps its dragged length.
  - `CalendarEventChip`: a long press tolerates 8px of finger wobble, and on an event that can be
    moved or resized it selects on release, so a drag after any hold stays a drag.
  - `WeekCalendarView`: the create popover stays on a narrow screen at large text sizes.
  - `WeekCalendarView`: with `onEventCreate`, a keyboard user can create an event from a "New event"
    control that shows on keyboard focus.
  - `WeekCalendarView`: after a keyboard delete, focus goes to a neighbouring event, else the day
    header.
  - `CalendarEventChip`: Edit focuses the title field and Cancel focuses Edit.
  - `WeekCalendarView`: today is marked as the current date, also in forced colours.
  - `WeekCalendarView`: sleep shading is drawn under events, so their text stays readable.
  - `WeekCalendarView`: in the create popover the end now follows the start, so changing the start
    keeps the event's length. Changing the end alone still sets the length.
- cbb3a6f: `LiveFeed` stops following on any scroll up, even a few pixels, so a slow or animated scroll is no
  longer undone by the next item. It resumes when you scroll back down to the end.

  `ActivityCard` moves its streak, status and visibility group onto its own row when the card is too
  narrow for it, instead of overflowing.

- 1e11ac9: Dialogs, popovers, menus, selects and hover cards fade and zoom again when they open and close, and
  tooltips when they open. Those beside a trigger slide out from it, a `Sheet` slides in from its
  edge, `MobileNav` fades, and a newly shown `NavigationMenu` panel slides in sideways. They had been
  running a 150ms animation that changed nothing. Reduced motion still turns it off. Tests that click
  straight after opening one may need to wait for the animation to end.

  `TrendChart`, `StackedBarChart` and `DayTimeline`: the hidden data table no longer lengthens the
  page with blank space when the chart is in a scrolling area.

  `LiveFeed`: `threshold` now only sets how near the end a scroll down must get to resume following.
  It no longer allows a small scroll up without stopping.

- 98217e0: An all-day event in `WeekCalendarView` now says it is locked in its accessible name (`lockedLabel`), like a timed event does. The date pickers' day buttons are named without the ordinal ("June 17, 2026" rather than "June 17th, 2026") and the month and year dropdowns start with their visible text ("January, Choose the Month"), so the open picker passes the `label-content-name-mismatch` check. Tests that look these buttons up by name need the new names.
- 1a8570c: - `TimeInput`: at large text on a narrow screen it wraps (AM/PM first, then the minutes) instead
  of running off the screen.
  - `WeekCalendarView` / `CalendarEventChip`: an event's accessible name now says its day, and
    ", completed" for a completed one. Tests that match the whole name need updating.
  - Upgrade note: if your app asks before a delete (from `onEventDelete`, `renderEventPopover` or
    `confirmLockedChange`), move focus yourself as your dialog closes. The calendar cannot see it
    close, and a dialog opened without its trigger leaves focus on the page body. In the dialog's
    `onCloseAutoFocus`, call `preventDefault()` and, if `document.activeElement` is the body, focus
    a stable element of yours, such as a wrapper around the calendar.

## 0.62.0

### Minor Changes

- 6308512: - `ChatPanel` with `role="dialog"` or `role="alertdialog"` renders a `div`, since an `aside` may not take those roles. Keep `role` fixed while the panel is mounted: switching element remounts its children.
  - `DialogFooter` and `SheetFooter` put 8px between stacked buttons on phones. `AlertDialogFooter` does the same, and `AlertDialogCancel` no longer carries its own top margin, so one used outside `AlertDialogFooter` needs its own spacing on phones.
  - `DatePicker` and `DateRangePicker` open on the month of the selected date (a range's start), not today's month, and take a new `defaultMonth` prop that wins over it.
  - `CalendarEventChip` and `WeekCalendarView` take `lockedLabel` (default `locked`), the word a locked event's accessible name carries.
  - `SidebarItem` and the sidebar's collapse button change colour at once, so text stays readable while the state changes.
  - The `DatePicker` and `DateRangePicker` calendar popups have accessible names, "Choose a date" and "Choose a date range".

## 0.61.2

### Patch Changes

- de57884: In Windows high contrast, keyboard focus on today in `MonthCalendarView` and on any day in `MiniMonth` uses the system highlight colour in Firefox too. It used to match the border that marks today or the selected day, so a focused day could look selected.

## 0.61.1

### Patch Changes

- 624bce5: The calendar toolbar's day, month and year selects and `DataTable`'s rows-per-page select draw their own box and chevron instead of the browser's, so they stay readable in dark mode in WebKit, which could paint light text on a light native control.

  `Toaster` takes its card colours from the design tokens, so a toast is dark in a dark app whatever the system theme is (it was white on a light system). Description, action, cancel and close buttons follow the tokens too, with a visible focus ring; `richColors` toasts keep their own colours. The colours come from `styles.css`; your own `style`, `toastOptions` and `!` classes still win. An explicit `theme` prop now only changes `richColors` and `invert` toasts, not the plain card.

  `WeekCalendarView`'s "N events continue" strip stays vertical in WebKit builds that keep buttons horizontal.

## 0.61.0

### Minor Changes

- abc2e82: `CalendarEvent` takes an optional `subtitle`: one truncated line on the event's chip, under its time, wherever a whole line fits. The event popover always shows it, and it is part of the chip's accessible name only when the chip draws it.

### Patch Changes

- abc2e82: `Badge` labels no longer change colour on hover. Only a badge that is itself a link or button (`asChild` around an `<a>` or `<button>`, or `badgeVariants()` on one) still does. If you set your own hover fill on such a badge, write it as `[:is(a,button)&]:hover:bg-…` so it replaces the built-in one.
- abc2e82: The feedback screenshot now shows inner containers where they are scrolled to. It used to show them
  from the top, so on an app that scrolls its main area rather than the window, the picture missed
  what was being reported.
- abc2e82: A calendar chip with a streak keeps its start time where the column is too narrow for both, such as a week view on a phone. It used to show an empty line. Long unbroken text, such as a link, now wraps in the event popover instead of scrolling it sideways.
- abc2e82: `DayTimeline`'s screen-reader table is clipped by a wrapper, as in the other charts, so it cannot widen a narrow page.
- abc2e82: `MonthCalendarView`: once every selected event has been deleted or replaced, a click opens an event again, a click on an empty day calls `onDayClick`, and the selection toolbar goes away. Before, the empty selection still counted.
- abc2e82: `CalendarEventChip`'s event popover is a tab stop while its content is taller than its room, so a long read-only description can be scrolled with the keyboard, and it shows a focus ring. README: how a CSS-first Tailwind app gets the `animate-in` classes.

## 0.60.0

### Minor Changes

- 63cf920: `WeekCalendarView`: on touch, once a long press has selected an event, a tap on another timed event
  adds it to the selection and a tap on a selected one takes it out, where a tap used to open the event. With
  nothing selected, and on all-day events, a tap opens the event as before. Mouse, pen and keyboard are unchanged.
  `CalendarEventChip` has a new `tapToSelect` prop for the same behaviour, off by default.

### Patch Changes

- 7aff5ae: `FeedbackWidget`'s screenshot is faster. It now copies only the style properties that can show in a
  still image (no transitions or logical duplicates, and only the custom properties that inline
  styles, SVGs and `<style>` elements use) and skips elements that are `display: none`. On a dense
  calendar week in Chromium at 1280x800 the median capture went from 2.6-3.9 s to 1.0-1.8 s.
- 7aff5ae: Long chart labels with no spaces now wrap instead of running off the right edge, in `ChartLegend`, the legends and hover cards of `TrendChart` and `StackedBarChart`, and in the `DayTimeline` legend. Chart hover cards are at most 256px (or 65% of the window) wide, a long value wraps before its label does, and the colour swatches keep their size.
- 7aff5ae: Long lists in `Select`, `DropdownMenu`, `ContextMenu` and their submenus now stop at the edge of the window and scroll. Before, a list taller than the window ran off it and the hidden items could not be reached with the mouse or by touch.

## 0.59.0

### Minor Changes

- 54523b1: `ColorSwatchPicker` accepts an `id`, set on the group element.
- 54523b1: `MobileNav`, `MobileNavTrigger`, `MobileNavContent`, `MobileNavItem` and `MobileNavClose`: a site header's menu for phones. A 44px menu button opens a full-screen list of links below `md` (768px). Links are yours: an `<a href>`, or a framework `Link` through `asChild`; `isActive` marks the current page. `MobileNavClose` makes a brand link in the top row close the menu, `actions` holds controls beside the close button, and `navLabel` names the `<nav>`. The menu closes on a chosen item, Escape, the close button, Back or Forward, and when the viewport reaches `md`. Focus returns to the menu button without scrolling the page, also after an item that leaves the reader there (a button, a new tab, a download, `mailto:`). After an in-page link Tab goes on from its target, and focus your app moved stays where it is.
- 54523b1: A line sparkline, and targets on `TrendChart`:

  - `Sparkline`: a small inline SVG line for a table cell or list row (`values`, required `label`, `color` 1..6, or `'current'` to take the text colour from a class or `style`), scaled to its own lowest and highest value and sized with `className`. `null`, missing and non-finite values are gaps, a lone value between gaps is a dot, and no values draw a dashed baseline. It ships no recharts.
  - `TrendChart`: `references` draws horizontal target lines (`{ label, value }`) and bands (`{ label, from, to }`). The axis extends to show them, and each is named with its value in the legend, the `aria-label` and the table caption. Without the prop nothing changes.
  - `TrendChart`: `yDomain="data"` fits the lines' axis to their values and the references instead of always including zero (the default, unchanged), for narrow-range values such as weight.
  - `TrendChart`: with `background` set, y-axis labels that fit the 60px axis are no longer cut off. The hidden background axis took their place and pushed them outside the chart.
  - `TrendChart` and `StackedBarChart`: the screen-reader table no longer makes a phone page scroll sideways. It now sits in a visually hidden wrapper; its cells are unchanged.

- 54523b1: Visible change: `Table` and `DataTable` are denser. A one-line body row is now 48px tall and cells
  and header cells have 12px side padding (before: 16px all round in cells). Taller content still
  grows the row. To keep the old look, pass `className="p-4"` to `TableCell` and `className="px-4"`
  to `TableHead`; in `DataTable`, set `meta: { className: 'px-4 py-4' }` on a column, noting that it
  reaches the header cell too and that nested tree rows indent from 12px.

  If you already set tighter cells (`p-2`, `py-1`), those rows get taller, up to 48px, because the
  height is now a class of its own: add `h-10` for a 40px row, or `h-auto` to size to the content.

- 54523b1: `TaskTimeFields` has a new `invalidField` prop (`'start'` or `'end'`) that puts `aria-invalid` and
  `aria-describedby` on that time input only. Without it both inputs get them, as before. The wrapper
  is now a `role="group"` only when you pass `aria-labelledby`, and it no longer carries
  `aria-describedby`, so the message is not read twice.

### Patch Changes

- 54523b1: `Button`'s `default`, `destructive` and `secondary` variants have a border in forced colours (Windows
  High Contrast), where they used to show as bare text. Nothing changes in normal colours. In
  forced colours it is 1px and wins over a border width you set yourself (`border-0`, `border-2`); use
  `forced-colors:border-0` to drop it. A button sized by its text grows 2px there.

## 0.58.0

### Minor Changes

- d1c884c: Things the apps had each built for themselves:

  - `ToggleGroup`: `disallowDeselect` (with `type="single"`) makes pressing the selected item do nothing, so `onValueChange` is never called with `''`.
  - `CopyButton`: a `Button` that copies `value`, shows "Copied" or "Copy failed" for two seconds and announces it to screen readers. `onCopyResult` reports the outcome, e.g. for a toast.
  - `ConfirmDialog`: one question and one action, on top of `AlertDialog`. An async `onConfirm` holds the dialog open while it runs and cannot be started twice, and a double click or a held Enter confirms once even when the parent asks its next question in the same open dialog; if it rejects, the dialog stays open. The rejection is not reported anywhere, so show the error in `onConfirm`. `tone` defaults to `default`, unlike `AlertDialogAction`, so a dialog that deletes something passes `tone="destructive"`.
  - `Progress`: `tone="warning"`.
  - `useMatchMedia(query)`: the library's own media query hook, now exported. `false` on the server and while hydrating.

  Changed look: the default `Progress` bar uses `--accent-text` instead of `--accent`, a darker green in the light theme, because the old one did not stand out enough from its track (2.31:1, WCAG asks for 3:1). The default dark theme looks the same; the CarsickYak theme changes to its own `--accent-text`.

  Windows high contrast (forced colors): selected, checked and current states that were only a background, text colour or ring were invisible there and now show. `Toggle`, `ToggleGroup`, `CalendarViewSwitcher`, pill `Tabs`, `FilterChip`, `Pagination`, `PaginationControl`, `BottomNavItem`, active `Sidebar` items, `TimeInput` AM/PM and the `DatePicker` calendar's selected day are filled with the system highlight colour; underline `Tabs`, a current `ListRow`, a selected `TableRow`, `AgentNodeCard`, `AgentNodeRing` and `MonthCalendarView` event get a highlight line. Colour swatches keep their colours, and `Switch`, `Slider` and `Progress` show their track and fill. Filled controls set `forced-color-adjust: none` while selected, so an icon or badge with its own colour inside one keeps that colour. Normal rendering is unchanged, except that a `Toggle` or `ToggleGroupItem` used as a tooltip's trigger now keeps its on look, which the tooltip used to remove.

- d1c884c: `ThemeToggle` takes `tooltipSide` (`top` by default), so in a sidebar footer its tooltip can open to the side instead of covering the button above. The README warns that a hand-copied Tailwind colour map silently misses the colours later versions add.

### Patch Changes

- d1c884c: Form controls are easier to see, and easier to tap.

  - Field borders (now including the `DatePicker` and `DateRangePicker` buttons), unchecked checkboxes, radios and `ChoiceCard` options, and the off track of `Switch` are darker in light themes and lighter in dark ones, so they reach 3:1 against the page, a card and a hovered table row. The change is in the `--input` token; `--border` is unchanged, so cards and dividers look the same. An app that sets its own `--input` keeps its own colour.
  - A checked `Checkbox`, an on `Switch` and a chosen `ChoiceCard` get an edge in the accent text colour, which reaches 3:1 where the green fill alone did not.
  - The gap inside the focus ring is the page colour instead of white in dark and CarsickYak themes (`Checkbox`, `RadioGroupItem`, `Switch`, `Select`, `PaginationLink`, `ColorSwatchPicker`, `Badge`, `Accordion`, `ChatFab`, `HeroCard`).
  - Text on a hovered primary `Button`, default `Badge` or `ActionConfirmCard` Send button, and on `Transcript` success, warning and error lines, reaches 4.5:1 in every theme.
  - **If your app sets its own `--accent`, set the rest of the accent tokens too.** Components now also draw with `--accent-hover` (hovered primary `Button`, default `Badge` and `ActionConfirmCard` Send, which used a lighter `--accent` before) and `--accent-text` (the edge of a checked `Checkbox`, an on `Switch` and a chosen `ChoiceCard`). They are not derived from `--accent`, so any you leave out stay the default green. Set `--accent`, `--accent-foreground`, `--accent-hover`, `--accent-hover-foreground`, `--accent-text`, `--accent-subtle`, `--accent-subtle-foreground` and `--ring` together, in light and dark; the README has a full example.
  - On touch screens `Checkbox` and `RadioGroupItem` answer to a 30 by 34px area: 7px past the box at each side, 4px above and 14px below. They are drawn at the same size and place, and a sticky header, footer or pinned column still covers them without a `z-index`.
    - Rows 24px or more apart in a flex or grid column (a `RadioGroup`) keep all their own taps; in a plain block or a list, a row's `<label>` can lose up to 4px at its top to the control above. Closer rows lose the difference at the bottom of each band, and under about 20px apart the lower row starts to take taps on the box above.
    - Links, fields and buttons at least 8px away keep their taps, except a block-level one straight below a control in a plain block parent: an `Input` 8px below a `Checkbox` loses the top 6px across the width of the area. Leave 14px there, or use a flex or grid column. Something placed before a control at a smaller gap than 8px loses the overlap.
    - A scroll container that fits tightly round a control needs 14px of padding below it and 7px at its end side, or it scrolls.

- d1c884c: Interaction fixes: the `NavigationMenu` trigger shows a focus ring on keyboard focus,
  `NavigationMenuLink` shows an inset one, `Pagination` wraps on narrow screens instead of
  scrolling the page sideways (`PaginationContent` now centres its items), `CountUp` shows a `to`
  value that changes after it first rendered (without counting again), and the `DataTable` sort
  buttons and rows-per-page select and the `ActionConfirmCard` reason input are at least 44px on
  touch screens.
- d1c884c: `WeekCalendarView` chips now lay out by the height they are drawn at, so a small `hourHeight` no longer cuts a title or a time through its middle. A chip with no room for two lines puts its title and time on one, a location or description shows only where its whole line fits, and a chip lower than one line of text draws the text smaller. A chip under 24px tall leaves its quick actions to the popover. At the default `hourHeight`, a 30-minute chip that also squeezed in a location or description now drops that line. All-day chips that open an event are 44px tall on touch. The colour swatches in the create form no longer show a white ring gap in dark theme.
- d1c884c: `Sidebar` no longer slides the page after first paint. On a phone, server-rendered HTML already has the collapsed width with its `SidebarItem` and `SidebarBrand` labels hidden, and applying the starting state (phone width or a stored collapse) changes the width at once. The width animates only when the user presses the toggle, or when a controlled `collapsed` changes. A width set through `className` is left alone. `SidebarContextValue` gains an optional `pending`, true until the starting state is read, for labels you render from `SidebarContext` yourself.

## 0.57.0

### Minor Changes

- cb2188c: Motion, focus, hit-target and icon fixes across the library (#649).

  - **Reduced motion:** `ScrollReveal`, `StaggerReveal`, `SplitText`, `ProgressLine` and `BrandSplash` show their final state at once, before and after hydration (`BrandSplash` still calls `onComplete`, and unmounts even when that prop changes during its fade); reveals are also visible with JavaScript off. `CountUp` shows its final value where `IntersectionObserver` is missing. `Sidebar`, `SidebarItem`, `SidebarBrand`, `Select`, `Tabs`, `Progress`, `HeroCard` and `EmptyState` drop their transitions.
  - **Focus:** `Sidebar`'s toggle, `SidebarItem`, a linked `SidebarBrand`, the `DatePicker` month / year options and the `NumberInput` steppers show a keyboard focus ring. `Select`, `Sheet`'s close button, `Badge`, `PaginationLink`, the `ActionConfirmCard` reason field and `DataTable`'s rows-per-page select ring on `:focus-visible` only; a `Select` trigger shows no ring after a mouse pick and shows it after a keyboard pick. Overrides written as `focus:ring-*` on `Select`, `Badge` or `PaginationLink` must become `focus-visible:ring-*`.
  - **Hit targets:** `Sheet`'s close button and `DataTable`'s expander and expand-all button are 24px, 44px on coarse pointers. A dense interactive `AgentNodeRing` answers to 24px (44px coarse) around its dot without a bigger layout box. `ActionConfirmCard` buttons, the `ChatPanel` close button, `PaginationControl` (wraps on a phone), `SidebarItem` and the `NumberInput` steppers are 44px on coarse pointers. `NumberInput` is at least 136px wide there, so its value stays visible; a column narrower than that needs widening.
  - **Icons and numbers:** icons in `size="touch"` `Button`, `Toggle`, `ToggleGroup` and `ListRow` are 24px (were 32px), `EmptyState` icons 24px (were 28px). `ChatFab`, `ChatPanel` and `CalendarEventChip` draw Lucide icons. `PaginationControl` and `NumberInput` use tabular figures. The selected `RadioGroupItem` uses `--accent-text` (light: 2.54 to 5.48:1 on the page).
  - **`Spinner`** stays deprecated and exported until the next major; its JSDoc and the README map each prop to `BorderTrace`.

- 43d36d5: New primitives and variants (#649):

  - `ThemeToggle`: light / dark icon button, controlled by `theme` / `onThemeChange` (next-themes' `resolvedTheme` / `setTheme` fit as they are), with its own tooltip; safe to server-render, no layout shift, 44px on coarse pointers.
  - `ChoiceCard`: one option of a `RadioGroup` as a card. Selected is an accent border, a light tint and a check, so it does not compete with a primary button.
  - `EmptyPanel`: `EmptyState` in a bordered surface panel, `size` `panel` or `compact`.
  - `Badge`: tinted `success-subtle`, `warning-subtle`, `destructive-subtle` and `info-subtle` variants.
  - `DataTable`: column `meta.align: 'right'` right-aligns the header (sort button included) and cells with tabular digits; selected rows show as selected (`data-state="selected"`).

  Changed looks:

  - `Toggle` and `ToggleGroup`: the on state is a tint (`accent-subtle` fill, `accent-text`, accent border) instead of a solid accent fill. The default variant now always has a 1px border, so it is 2px wider.
    - Overriding the on-state colours now also needs `data-[state=on]:border-*` and `data-[state=on]:text-*`, not only `data-[state=on]:bg-*`.
    - `className="border"` on a default `Toggle` needs a border colour too (`border border-border`): the variant's own border is transparent.
  - `DataTable`: a pinned column takes the colour of the panel it sits in and of a selected row. It reads `--panel-surface`, which `Card`, `EmptyPanel`, `HeroCard`, `ChatPanel`, `Dialog`, `AlertDialog`, `Sheet`, `Popover` and `HoverCard` set; set it on a panel of your own whose background is not the page's. Where you put `bg-background` on or inside one of them that holds a pinned table, set it back: `[--panel-surface:var(--background)]`.
  - `EmptyState`: a `null` or `false` `icon` draws no empty circle.

- c4a766a: Contrast and token fixes (#649). Light `--success-text`, `--warning-text` and `--muted-foreground`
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

### Patch Changes

- cb2188c: `AgentNodeRing interactive={false}`: the `group` is now named by the node's `name` (all sizes). A passed `aria-label` or `aria-labelledby` still wins. The interactive button's name is unchanged.
- cb2188c: A consumer's own fonts now win over the library's defaults. `styles.css` and `themes/carsickyak.css` set `--font-sans`, `--font-serif` and `--font-mono` as low-specificity defaults in the `theme` cascade layer, so a `next/font` variable class, a `:root` rule or a Tailwind `@theme` block overrides them whatever the import order and wherever the theme class sits. The preset maps `font-serif` to `--font-serif`, as it already did for sans and mono. With no fonts set, the rendered defaults are unchanged, except that a CarsickYak theme class on a nested element now sets the default serif for the whole page rather than for that element only.
- cb2188c: `Progress` draws its bar against `max`. It assumed 100, so `value={3} max={4}` showed 3% instead of 75%. The bar also stays inside its track when `value` is out of range.

## 0.56.0

### Minor Changes

- d7934f5: `WeekCalendarView` all-day chips call `onEventClick` (#646): with the handler they render as buttons (click, Enter or Space; focus ring; named by the title) and pass the same `(event, info)` as timed chips. Without it they stay inert labels.

## 0.55.0

### Minor Changes

- 80b9fab: `MiniMonth`: `renderHeader` slot (context `MiniMonthHeaderContext`: `displayed`, `label`, `size`, `showMonth`, `showPreviousMonth`, `showNextMonth`; month announced from an sr-only live region), `size="touch"` (44px controls, 308px wide), Home/End/PageUp/PageDown keys. New `MiniMonthSelectHeader` preset (prev arrow, Month and Year selects, next arrow; its own entry, so `MiniMonth` alone does not pull in the Select) and `miniMonthYearOptions(currentYear, shownYear, span)`. `FOCUS_BANDS` is now exported from the barrel; a consumer's Tailwind must `@source` the package's `src/` to emit its classes.

## 0.54.0

### Minor Changes

- 0f99cb9: Tailwind CSS 4 and tailwind-merge 3 (#312). **Breaking for Tailwind 3 consumers:** the `tailwindcss` peer is now `^4`.

  Consumer migration: swap `tailwindcss` + `autoprefixer` in PostCSS for `@tailwindcss/postcss`, then in your global CSS:

  ```css
  @import 'tailwindcss';
  @config '../tailwind.config.ts'; /* the config with presets: [cyUIPreset]; drop its content array */
  @source '../node_modules/@crawfordyoung/ui/dist';
  @import '@crawfordyoung/ui/styles.css';
  ```

  Library classes are renamed for Tailwind 4 (`shadow-xs`, `backdrop-blur-xs`, `rounded-(--radius)`, left-to-right stacked variants) and render as before; under Tailwind 4 main's `rounded-[--radius]` on `HoverCard` / `Kbd` compiled to an invalid value, now fixed. `styles.css` sits in `@layer base`, so your `border-*` colours win in either import order. The preset drops `borderColor.DEFAULT` (the base layer paints the default border) and adds `animationTimingFunction` so `ease-out` / `ease-in-out` keep the brand curves on `tailwindcss-animate` overlays. `cn` uses tailwind-merge 3 and now also merges the preset's `duration-{instant,fast,base,slow,hero}`, `ease-{out,in-out,exit}` and `animate-*` classes. Focus outlines drop the bare `outline` token (Tailwind 4's `outline-<width>` sets the style). `FormField` keeps Tailwind 3's spacing between its parts (Tailwind 4's `space-y-2` dropped the gap under the inline label), and the `WeekCalendarView` "+N more" summary pads its vertical label on the physical top and bottom (Tailwind 4's `py-*` is logical, so it pointed sideways in `vertical-rl`).

  Consumer-visible Tailwind 4 changes, inherited and not overridden: buttons get `cursor: default`, preflight zeroes table-cell padding, `space-y-*` / `divide-y-*` put the margin or border on the other side of each child, and the default palette is oklch, so components built on it (`CalendarEventChip` colours, `LeaderboardTable`, `PointBadge`, `StreakBadge`, `ActionConfirmCard`, `TokenChip`) shift a few shades. `hover:` / `group-hover:` styles apply only under `@media (hover: hover)`, so a tap on a touch screen no longer leaves them stuck on. `translate-*` now sets the separate `translate` property, so `Dialog` / `AlertDialog` zoom in already centred instead of jumping into place, and the `Select` popper's slide distance shifts slightly. `FormField`'s default gap is no longer replaced by a `space-y-*` in your `className`; pass `[&>:not([hidden])~:not([hidden])]:mt-N` to change it.

## 0.53.0

### Minor Changes

- 490e4bb: `AppShellProps` is now exported from the barrel. `ChatFab` `bottomOffset` sets `bottom` through a class instead of inline style, so a responsive `className` such as `md:bottom-6` undoes the lift from `md` up (for a `BottomNav`); a non-responsive `bottom-*` or `inset-*` in `className` now replaces the lift. `WeekCalendarView` chips no longer show the grab cursor on a view with `onEventEdit` but no `onEventMove` (new `CalendarEventChip` `grabCursor` prop, default `true`).

### Patch Changes

- aa142f2: Feedback redaction now hides the value of a credential header written as a `[name, value]` tuple (fetch's array form of `headers`, e.g. `[["x-api-key","…"]]`), double- or single-quoted, at any JSON escape level.
- 75159b3: Narrow the `tailwindcss` peer range from `^3 || ^4` to `^3.4.19 || ^4`. The components use Tailwind 3.4 features (`has-*`, `forced-colors:`, `size-*`, the `min-w-*` / `min-h-*` spacing scale, `dvh`, the `/15` opacity step), so 3.0 to 3.3 silently dropped those styles, and 3.4.0 to 3.4.18 compile the calendar chip's `not(...) and (max-width: ...)` container variants as `max - width`, so a locked narrow chip kept its resting lock and title reserve.

## 0.52.0

### Minor Changes

- 2b29486: `WeekCalendarView` `onEventClick` takes an optional second argument, `CalendarEventClickInfo` (#383): `source` (the stored event, with its real id, `start` and `end`), `occurrence` (the whole occurrence the clicked piece belongs to, never clipped to a day), `isOverflow` and `isRecurrence`. The first argument is unchanged, so a callback taking one argument keeps working: a continuation piece still arrives as `<id>:overflow:<date>` and a series instance as `<id>:recur:<date>`.

### Patch Changes

- 2f572da: `CalendarEventChip` no longer reads its start time twice in its accessible name: when only the start time shows, the visible text is `aria-hidden` and the sr-only range carries it ("Team standup, 9:00–9:30 AM").
- 068e3bc: `hoverShrinkCreate` follow-ups (#263): a 30-minute chip's edge strip is 8px tall and no longer covers the end resize handle's corner; the stored unshrunk box follows the grid when it scrolls; its width now excludes the day column's 1px border (the chip restores the moment the pointer leaves it); only the chip the pointer shrank animates its width; the gutter pixels are one shared constant.
- 50ccddc: `WeekCalendarView`: a second finger lifting outside the grid no longer clears the first finger's pending or engaged chip drag.
- 49170ea: `FeedbackWidget` redaction hides more credentials in prose. When a credential name is itself the value of another (`token: pwd: S3CRET`, `token = pwd: S3CRET`, `token: pwd is S3CRET`), the second name's value is now hidden too, as plain text and inside a JSON string (`:`, `=` and lower-case `is` separators; URL-encoded `is` chains are not covered). A value that ends like a credential name (`S3CRETxapikey is …`) is still hidden as a value and never kept as a name. When the whole captured text is one JSON document and a credential word ends one of its strings with the value in the next string (`["token:", "x S3CRET"]`, `{"log":["password=", "x S3CRET"]}`), that next string is now hidden and the document stays valid JSON. Text that was hidden before is still hidden.
- 0cd30e8: `FeedbackWidget` redaction closes four shapes that still showed a secret. A chained credential name that ends a JSON string now hides the next string (`["token: pwd:","S3CRET"]`, with `:`, `=` or `is`, in arrays and object values, past the end of the container it closes). A credential word ending a string hides the strings of the value after it even when that value is nested (`{"a":"token:","b":["S3CRET"]}`, `{"a":"token:","b":{"c":"S3CRET"}}`, `["token is","S3CRET"]`); scalars there stay shown, as before. JSON embedded in text is read as JSON, so a console line that joins its arguments with spaces, an error message or a log line hides what a credential word names in it, even after brackets that never close, and JSON inside a JSON string value is read at every depth (`{"body":"{\"token\":\"S3CRET\"}"}`). A name ending a JSON array or object document, or a JSON string inside one, carries to what follows it: the next document or word (`["token: pwd:"] S3CRET`), or the value after the string (`{"a":"[\"token:\"]","b":"S3CRET"}`); that can hide a little more than the secret. URL-encoded text is read once decoded (`msg=token%20is%20pwd%20is%20S3CRET`, `+` as space), and `is` reads in any case (`token IS S3CRET`, `token Is S3CRET`). The JSON is found in one pass, so redaction stays linear in its input. Whole JSON documents stay valid JSON, and text that was hidden before is still hidden.
- 2b29486: `WeekCalendarView` resize writes the moved edge as a `toISOString()` instant (`...Z`) instead of offset-less local text (#399), matching the Time semantics invariant and the untouched edge's stored form. A consumer comparing the committed `start` / `end` as strings should compare `new Date(x).getTime()`.

## 0.51.2

### Patch Changes

- 2eb1c4a: Calendar follow-ups (#254): a single `WeekCalendarView` `onEventMove` now reports `start` / `end` as `toISOString()` instants, like a group move (it used to emit offset-less local text). Enter or Space on a `CalendarEventChip` fires `onClick` once, not twice. A mouse chip drag released outside the grid is cancelled, whether or not it had started moving (it used to stay live, so the next click on the grid committed the move). A `pointercancel` from another finger no longer drops the active touch gesture, and a cancel while idle no longer re-renders. Escape clears the selection (and cancels a drag) only when it comes from inside the calendar (or nothing is focused). A throwing or rejecting `confirmLockedChange` still counts as a refusal and is now also rethrown asynchronously so error reporting sees it.
- 9b89301: `DataTable` header cells now pass `colSpan`, so a grouped header spans its leaf columns. A static `AgentNodeRing` (`interactive={false}`) puts "selected" right after the name on the dense size too, as the round sizes already did.
- fa96c21: `DatePicker` / `DateRangePicker` pass their `fromYear` / `toYear` bounds to react-day-picker as `startMonth` / `endMonth` (v10 removed `fromYear` / `toYear`; `startMonth` / `endMonth` work in v9 too). Built and tested against react-day-picker 10 and framer-motion 15; peer ranges (`>=9`, `>=12`) unchanged.
- 08b858d: `FeedbackWidget` opens the report dialog first and captures the screenshot into it ("Capturing screenshot…" status), so a dense page no longer holds the dialog back. Send needs no screenshot: a report sent before the capture settles goes without one, and a capture that settles after the dialog closed is ignored. The page is still cloned on the main thread, so on a dense page the dialog can stop responding until the clone finishes. The capture filter also leaves the dialog backdrop out of the shot. The default capture now renders `document.body` and undoes the open dialog's scroll lock on the clone only, so the shot is not cut off on a `html, body { height: 100% }` page and the live page never shifts.
- f4fe634: `CalendarEventChip` and `MonthCalendarView` pills now suppress the native context menu while a touch long press is still pending, not only after it fires.
- a8b6025: `ProgressLine` that mounts with `active` now renders its line on the first render instead of one effect later; an uncontrolled `Sidebar` mounted after hydration (a client-only `createRoot`, or a client-side navigation in a hydrated app) now starts in its preferred state (collapsed at phone width or with a stored collapse) on the first render instead of one effect later, with hydration still matching the server. Internal state handling in `Sidebar`, `BorderTrace`, `TimeInput`, `SplitText` and `FeedbackWidget` moved off render-time ref writes and effect-driven `setState` (react-hooks compiler rules re-enabled), with no other behaviour change.
- 51ed2ac: Feedback redaction reads credential names after decoding (#596): one normalizer decodes `%XX`, `\uXXXX` and JSON string escapes at any nesting level, and reads CR / CRLF / tab / whitespace around separators as a gap. A cookie, authorization or `x-api-key` line name reads its value to the line end past any whitespace before its separator (VT, FF, NBSP, U+2028, 9–16 spaces or tabs) and past a line break after it. Names are matched on the decoded text (JSON keys, headers, form and query names, prose, URL userinfo, HTML `value` / `content` attributes). An offset map cuts the original characters, so an escaped key keeps its spelling and valid JSON still parses. It runs before and after the regex passes, and every pass tracks the source span each kept character shows, so any character the regex passes alone would hide gets a marker too: the result never hides less than 0.51.1 did (its passes are kept unchanged for that floor). This fixes the leaks in #480, #488, #489, #493, #504, #510, #511, #560, #566, #567, #572, #574, #576, #577, #581, #583–#588, #592 and #595. Some text is now hidden that was kept before (for example, a 32+ digit hex run written with `%XX` takes its tail). At the 150,000-character cap, `%22 ` repeated now takes ~190 ms in Bun and ~510 to ~640 ms in Node 22 (was ~140 / ~450 to ~490 ms), and every other shape measured at most ~270 ms (was at most ~60 ms); time about doubles as the input does, including runs of repeated names (`token:token:…`). Out of scope, read only as written: text encoded twice, an escaped-space separator, a whitespace-split name, escaped token shapes, a value under an escaped name ending at a decoded space, an escaped name in prose with no `:` or `=`, a form `+` before the separator, whitespace percent-encoded as multi-byte UTF-8 or outside JS `\s` (U+0085), an escape letter right before `Bearer`, the second word of a non-header prose value, and more than 16 whitespace characters around a separator.
- 7600287: `WeekCalendarView` Ctrl/Cmd+Z restores a deleted event only when the key comes from inside the calendar or from no focused element, so native undo in fields elsewhere on the page is no longer blocked (#615).

## 0.51.1

### Patch Changes

- 76e4a30: `AppShell`: the scrolling `<main>` is now always a tab stop, even when its content fits or has its own focusables (`tabIndex={0}`, inset focus ring), so overflowing content with nothing focusable in it can be scrolled from the keyboard (axe `scrollable-region-focusable`). Focus order is sidebar, topbar, main, then the main's own content.
- 44c7f92: `redactSecrets` (feedback capture) hides the whole value of a credential header that follows a `\u` escape (`x\u000aCookie: Basic …` kept the token after `Basic`, #556) or has an escaped space one JSON level down before its separator (`Cookie \\t : Basic …`, #557). JSON input stays valid JSON.
- 3b13902: `FeedbackWidget` redaction hides hex secret tails it used to leave visible. A hex run now takes its `+` / `-` base64 tail and `=` padding, so a run after a `\b` or `\f` escape no longer leaves `-AbC9` beside the marker (#534). A tail stays visible, as before, when it holds any word a later pass reads a credential by (`password`, `mypwd`, `xsid`, `Bearer`, `name`, …); hex runs inside a kept tail are still hidden. In a decoded form-encoded run the tail may also start at and cross a form `+`, so the run and its whole tail hide together after `%5Cb`, `%5Cf`, `%5Cn` or `%22` (#535); a `+` right after the tail stays as written, and every other pass reads the run decoded as before. Hex digits written as `%XX` escapes after an encoded escape (`%5cn%30%31…`) are read as the digits they encode and hidden when the run is all encoded or alternates (#540); an encoded prefix followed by 30 or more written digits is still left visible (tracked separately).

## 0.51.0

### Minor Changes

- c496251: `AppShell` gains an optional `bottomNav` slot and the library adds `BottomNav` / `BottomNavItem`: a phone tab bar fixed to the bottom edge below `md` (64px plus `env(safe-area-inset-bottom)`, a `<nav>` named "Main navigation"), up to 5 items with the icon over the label, at least 44px each, `isActive` marking the current one with `aria-current="page"`, and `asChild` for a framework Link or a button. With `bottomNav` set, below `md` the shell hides the sidebar rail, pads its main by the bar's height so the last content scrolls clear of it, and takes the dynamic viewport height; at `md` and up the layout is unchanged. Closes #245.
- db4f34f: `Button` `default`, `sm`, `xs` and `icon` sizes reach a 44px minimum target on coarse (touch) pointers; fine pointers are unchanged (#248). Library parts built on `sm` buttons (`CalendarNavBar`, `FeedbackWidget`, the `LiveFeed` pill) grow to 44px on touch too. `Card` takes `size="compact"` (`p-4` instead of `p-6` on header, content and footer); exports `CardProps` and `CardSize` (#246).
- d139d5a: `ChatFab` takes an optional `bottomOffset` (px number or CSS length) that lifts the fixed button above a sticky bottom bar: its usual 1.5rem gap plus the offset plus `env(safe-area-inset-bottom)`, carried in the `--chat-fab-bottom-offset` custom property. Without the prop the placement is unchanged; ignored for `position="static"`. #251
- b98e053: `ListRow` gains `size="settings"` (48px minimum row height, hairline `border-b` divider dropped on the last row), a `description` help line under the label (wired to an `asChild` main via `aria-describedby`) and `descriptionId` for a control in `action`; `SettingsRows` story. Closes #247.
- 7a81787: Add `StickyActionBar`: a bottom Save / Cancel area that sticks to the bottom of its scroll container, pads past the device safe area (`env(safe-area-inset-bottom)`, floor 0.75rem), and takes the consumer's buttons as a right-aligned, wrapping row. Replaces app-side safe-area shims.
- e48e6fa: `TimeInput` takes `size="compact"` for a phone column where `sm` (about 241px) and `md` (about 256px) overflow: narrower steppers, number fields and AM/PM pills, about 40px less than `sm`. Buttons stay at least 24px wide and grow to 44px tall on coarse (touch) pointers; the default `sm` and `md` renderings are unchanged (#249). A consumer's own narrow-screen shim can be deleted: pass `size="compact"`. `TimeInputSize` now includes `'compact'`.

### Patch Changes

- 56501a6: `FeedbackWidget` redaction hides credential headers it used to leave visible: a header right after a one-letter JSON escape (`{"a":"x\nCookie: Basic …"}`, #529), a header whose space before the separator is a JSON escape (`\t`, `\u0009`, `\u0020`: #526, #532), and the value of a key holding a header that runs onto later lines, outside JSON (#530) and in a JSON document (#531), where the value becomes `"[redacted]"` and the document stays valid.
- 9c783bf: `WeekCalendarView` chips no longer advertise drags nothing handles: the grab cursor shows only when `onEventMove` (or `onEventEdit`, for shift+drag recurrence select) is wired, and the resize strips render only when `onEventResize` is wired. `CalendarEventChip` renders its `data-resize` strips only when `onResizeStart` is given.

## 0.50.32

### Patch Changes

- 7f106ac: `FeedbackWidget` redaction no longer leaves part of a percent-encoded UTF-8 character behind when a hidden hex or base64 run starts in the escape of that character's last byte (`caf%C3%A9<run>` gave `caf%C3[redacted]` and `%E2%80%9C<run>` gave `%E2%80[redacted]`, which `decodeURIComponent` rejects). The marker now also replaces the escapes of the character's lead byte and any continuation bytes before that one, together with the `%5C` and backslash runs before them, so the text decodes. Only bytes that form one valid 2-, 3- or 4-byte UTF-8 sequence with that escape are taken (upper- or lowercase hex); a stray, overlong or cut-short byte stays as before.

## 0.50.31

### Patch Changes

- 9e0da58: `FeedbackWidget` redaction no longer leaves a bare `%` when a hidden hex or base64 run starts inside a `%XX` escape (`%5Cn<hex>` in URL-encoded nested JSON gave `%[redacted]`, which `decodeURIComponent` rejects). The marker now replaces the escape's `%`, the `%5C` (encoded backslash) run right before it, and any literal backslash run before that, so the text decodes (a UTF-8 lead byte before the escape, as in `%C3%A9<run>`, is still left behind, #546). A run that starts in a `%22` still takes that JSON quote with it, as main already did. Only a `%` followed by two hex digits counts; text without such an escape redacts exactly as before.

## 0.50.30

### Patch Changes

- 0f44144: `FeedbackWidget` redaction's final escaped-hex pass now also hides a 32+ hex run right after a `\uXXXX` escape that decodes to a character other than a word character (`[A-Za-z0-9_]`) or a backslash, keeping the escape (`\u0020[redacted]`). After an escape for a word character or a backslash, which may be part of an escape one JSON level down (`\u005c\u006e` is `\n` there), the run stays visible, as before. It also hides such a run one JSON level down, where `JSON.stringify` writes the escape as `\\n` inside a string opened by an escaped quote. Without an escaped quote before it, a literal backslash (`C:\\n…`, a Windows path) is kept. Number rule: after a `\u` escape or a nested escape (not a top-level `\n`, `\t` or `\r`, plain or URL-encoded), a run that could be part of a JSON number (digits with at most one `e`) stays visible, so `{"a":"[1\u002c1234…]"}` stays valid JSON one level down. A run after a top-level `\n`, `\t` or `\r` is hidden as before, digits or not, so `{"a":"[\t<32 digits>]"}` is still invalid one level down. Known over-redaction: after an escaped quote `\"`, in JSON strings or plain text and across lines, a 32+ hex run after `\\n`, `\\t`, `\\r` or `\\u`, or after any backslash run of 2 (mod 4) before those letters (6, 10, …) (same decoded-character and number rules) is hidden, e.g. a Windows path `C:\\n<hex>`, until a bare `"` or a `\\"` (an even backslash run); in URL-encoded text `%5C%22` does the same until `%22` or `%5C%5C%22`.

## 0.50.29

### Patch Changes

- dffb936: `FeedbackWidget` redaction hides a 32+ character hex run that follows a `\n`, `\t` or `\r` escape, in JSON or plain text (`\n0123…`) and URL-encoded (`%5Cn0123…`, `%5c` too). The escape letter is a word character, so the hex pass never matched there, and an all-lowercase hex run never looked random enough for the base64 pass. A final pass over the finished output replaces only those hex digits and keeps the escape letter (`\n[redacted]`, `%5Cn%5Bredacted%5D`), so JSON stays valid; the backslash counts only after an even run of backslashes, the letter is lowercase only (`C:\data\N…` is left alone) and the run must end at a word boundary. Since it only rewrites hex digits still visible after every other pass, it never shows anything those passes hid. In a captured request URL, a query value holding such a run is hidden whole, as for any other secret in a value.

## 0.50.28

### Patch Changes

- 75d44a8: `FeedbackWidget` capture: releasing it removes the `loadstart` / `readystatechange` watchers of XHRs opened but never sent, so nothing is left on them (#505). On an engine without `WeakRef` they stay, as before.
- 75d44a8: Feedback capture: two redaction passes no longer turn valid JSON into invalid JSON. A credential JSON key ending in an escaped backslash (`{"password\\":"x"}`) now gets `"[redacted]"` instead of a value with stray backslashes (#509). Where the captured text parses as JSON (for URL-encoded JSON, its decoded text) and is still JSON when the hex or base64 pass reaches it, a long hex or random-looking run right after an odd run of backslashes ending in a `\n`, `\t`, `\r`, `\b` or `\f` escape keeps that whole run and letter (`"\n[redacted]"`, `"a\\\n[redacted]"`); an even run, or a run before any other letter, is removed with it, so no escape is left dangling (#514). Captured text that is not JSON keeps no such escape, even where earlier redaction passes leave JSON behind: a backslash there is literal, so the backslashes and the letter after them are removed with the run, as that letter starts the secret. Which runs are redacted is unchanged. The output hides every character it hid before except that kept escape letter and the JSON quotes, backslashes, brackets, commas, colons and whitespace kept so the JSON stays valid.
- a90812e: Feedback capture: three more redaction passes keep valid JSON valid, and an XHR open used up during `addEventListener` is no longer recorded. In a JSON document a credential header line (`cookie`, `set-cookie`, `authorization`, `proxy-authorization`, `x-api-key`) closes its string right after `name: [redacted]` and every later string or scalar on that line becomes `"[redacted]"`, instead of cutting the document off at the line end (#518). A URL-encoded run that starts on the letter of a JSON escape (`"\nn…%22"`) keeps a one-letter escape (`\n`, `\t`, `\r`, `\b`, `\f`) before the re-encoded run, and drops the backslash of a `\u` escape whose digits the redaction took (#519). A JSON number holding a hex run of 32 or more digits is replaced whole, sign, fraction and exponent included, by `"[redacted]"` instead of leaving `-`, `1.` or `E+5` beside a bare marker (#520). Text that is not one JSON document reads as before, and nothing hidden before is shown. `FeedbackWidget` capture records an XHR open before adding its watchers, so an app that fires a watcher, re-opens or releases from inside `addEventListener` no longer leaves the used open's URL to be logged by a later send (#521).

## 0.50.27

### Patch Changes

- 555cb0f: Feedback capture: the `name: value` prose redaction no longer breaks JSON. Where the text it gets (after the earlier redaction passes) parses as JSON as a whole and its prose reading would leave invalid JSON, every JSON string or scalar that reading touched, keys included, is replaced whole as `"[redacted]"`, and a credential's JSON value after a credential word or prose-only key (`{"basid": [1]}`) is replaced whole the same way, so the JSON stays valid and hides at least what the prose reading hid. Everywhere else the output is unchanged; because the earlier passes can turn captured text that isn't JSON into JSON, this also covers some such text (#499).

## 0.50.26

### Patch Changes

- 29212ba: Feedback capture: a credential-named HTML tag with any double-quoted attribute that holds more than what can sit between two JSON strings (`<input class="field" name='password' value=",secret">`) has its `value` / `content` redacted whole again (#501). An XHR `open` is no longer recorded for a later patched `send` once a native `send` or a native re-open the capture never saw used it (seen through `loadstart` / `readystatechange`), nor for a send through a patch kept past release; an XHR that refuses event listeners is sent unrecorded instead of the patched `send` throwing (#500).

## 0.50.25

### Patch Changes

- b685915: Feedback capture: a credential-named HTML tag's `value` / `content` with no closing quote is now redacted to the end of its line (#487), and, in a tag whose credential name is single-quoted (so it may sit in a JSON string), a single-quoted value stops at a double quote, so markup inside a JSON string never takes the JSON's closing quote with it. In such a tag a double-quoted value that is empty, only whitespace, or starts like JSON after a string's closing quote (`value=","n":1}`) is left as written, so redaction keeps that JSON valid (#492). A tag whose credential name is double-quoted can't sit in a JSON string and is redacted as before. An XHR `send` now uses up the method and URL of the `open` before it: a request sent, after an earlier send, following an `open` the capture never saw (a native `open` saved before install) is sent unrecorded instead of under the previous open's method and URL, and a `send` that throws before a request starts keeps the open for the next one (#496).

## 0.50.24

### Patch Changes

- 31be8cb: Feedback capture: an XHR re-opened from a `loadstart` listener, which runs inside `send()`, now records the request it cancelled as a network error (status `null`) instead of leaving it to be finished by the next request's `loadend`; a send nested in that listener is recorded as the XHR's current request, and the outer send no longer overwrites it (#490). Releasing the last hold now retires every request still in flight (its entry keeps status `null`; a request sent later through a patch the app kept is still recorded), so one re-opened after a reinstall never finishes an entry of the old install, and a request superseded through a native `open` the app saved before install is recorded as cancelled rather than taking the next request's status, when that next request is sent through the patched `send` (#486). Uninstall now deletes the own `open` / `send` / `abort` copy the patch created on an `XMLHttpRequest` prototype that inherited the method, so each method's own-property descriptor is as it was before install; a copy that can't be deleted (a prototype sealed since install, a Proxy refusing or faking the delete) is assigned the original back, as before (#491). The buffer now orders XHR entries by send start: an outer request's entry goes ahead of any request a listener sent inside its `send()`, so when those fill the buffer to `limit`, the outer entry is the oldest and the first evicted.

## 0.50.23

### Patch Changes

- cf9838d: Feedback capture: an XHR re-opened while its request is still in flight no longer leaves the old request's `loadend` listener attached, which made the next request's status overwrite the old entry. The cancelled request is recorded as a network error (status `null`), the way an `abort()` is, since native `open()` ends it without a `loadend`; a request that had already finished when a load listener re-opened its XHR keeps its own status. The stale `loadend` Chromium fires after a re-send from `onload` (at `OPENED`, status 0) is skipped, so it no longer records the retry as a network error and drops its real status. `XMLHttpRequest.prototype.abort` is now patched, to settle a request already at `DONE` before the native `abort` resets it: one aborted from `onload` or `readystatechange` keeps the status it finished with (and an error's text body), and its listener is removed. The patched `abort` passes its `this` and arguments to the native one unchanged. An accessor `abort` with a setter is replaced through that setter; one that is read-only (a non-writable value or a getter without a setter) or whose getter throws is left alone, and the other patches still install. When `open` or `send` can't be replaced (a frozen prototype), install still throws, as before, but first undoes the patches it already applied, even when one of those undos throws (an app's `abort` setter): every undo runs and the install's own error is the one thrown. Releasing the last hold likewise runs every undo and then rethrows the first error (#482).

## 0.50.22

### Patch Changes

- e347c13: Feedback capture: a cross-origin stylesheet or `@import` that loads after a screenshot has started (while html-to-image is being imported or cloning the page) now stays out of the network buffer too. The screenshot's stylesheet URLs are read when html-to-image fetches them, not when the capture starts, so such a sheet's private URL is no longer recorded in the report (#334).

  Feedback redaction and capture follow-ups (#257): a prose value in escaped quotes inside a JSON string (`password=\"S\"`, `token: \"S\"`) is redacted whole, and a query or prose value stops before an escaped closing quote instead of eating its backslash; JSON keys are found with a line break or any run of spaces before the colon, at any length, and when the key is itself quoted (`{"\"token\"": …}`); URL-encoded JSON in free text is decoded, redacted and re-encoded (a run that does not decode as UTF-8 is left as written); a credential-named HTML tag whose value contains `>` is redacted. Redaction now scans at most 150,000 characters per text (was 1,000,000) to bound the main-thread cost of each patched `console.warn` / `console.error`. URL-encoded JSON redaction also reads `+` as a space (form bodies: `%22my+pass+phrase%22` is redacted whole) and scans a run right after a stray `%`. The fetch and XHR patches hand the real `fetch`, `open` and `send` the caller's own arguments, and the patched `fetch` settles with exactly the value or rejection reason the real one gave (the same object, even an `AbortController` reason that cannot be stringified); the fetch and XHR patches read properties (`href`, `url`, `method`, `status`; an error response's `clone().text()`) but the patches never call `toString` or `valueOf` on anything the app passed: a non-string method is recorded as `?`, a `fetch` input object is recorded only from a string `href` (URL-like) or `url` (Request-like), an XHR URL object only from a string `href`, and is otherwise left out, and a rejection reason that is neither an Error nor a primitive is recorded by its type (`[object]`). What the capture cannot read leaves the request unrecorded or partly recorded, never failed: a throwing or `NaN` clock (a clock failing only at the end keeps the status with a 0 duration), a screenshot stylesheet resolver that throws (#481), an XHR URL whose `href` getter throws, or a wrapper's `fetch` resolving with a non-Response or a used body; `fetch(null)` reaches the real `fetch` unchanged. XHR `open` runs natively first and is recorded only when it returns, and a `send` the browser rejects (a second `send`, or a failed synchronous request) is rethrown unrecorded.

## 0.50.21

### Patch Changes

- 144ac5a: `WeekCalendarView` measures each day column's fractional content width from its ResizeObserver (`contentRect`, which Safari 13.1-15.3 also have) for the continuation summary, strip and title floors, instead of the integer `clientWidth`, which rounds up as well as down: the continuation summary's 24px target drew as narrow as 23.78px in the 52-104px columns where its floor sets its width (#476).

## 0.50.20

### Patch Changes

- 307f2c3: `WeekCalendarView` holds each middle-day continuation strip to 26px (was 12px), so split strips meet WCAG 2.5.8 target size through its spacing exception, and draws the "N events continue" summary wherever a day's strips can't each have that in half the column, at any width (two strips in a column under 104px, three under 156px; four or more as before). Strips no longer split the half-column cap into slices under the target size; a lone strip stays a strip, and in a narrow column it is now held to 26px capped at half the column (about 21.5px at 390px, was 12px), leaving less room for that day's other events.
- 307f2c3: `WeekCalendarView` keys each drawn piece by its source as well as its id, so a consumer event whose id equals one the view generates (`x:overflow:2026-05-04` beside a multi-day `x`) no longer duplicates React keys, and hover-shrink shrinks only the hovered chip.

## 0.50.19

### Patch Changes

- 03e1ba7: `WeekCalendarView`: every event you pass is now its own event, whatever its id says. Before, an id holding `:recur:` or `:overflow:` (e.g. `team:recur:planning`, `conf:overflow:2026-05-01`, `team:recur:2026-05-04`) could be taken for one of the view's own repeat or next-day pieces: it could not be dragged or edited, its `renderEventPopover` content was not shown, dragging or editing it could throw, a continuation's popover could show another event's range, and beside a repeating `team` the id `team:recur:2026-05-04` was selected, moved and deleted as the whole `team` series. The view now knows its pieces by the objects it draws for each event, never by reading an id, so drag, edit, delete, selection and the popover all act on the event you passed. The ids your handlers receive are unchanged (#460).
- 03e1ba7: `WeekCalendarView`: the first day of a multi-day timed event that starts at 00:00, and any timed event running 00:00 to 24:00, now draws as the "continues all day" strip down the left of the day column, as its middle days do, instead of filling the column and blocking a drag-create there. Its popover says "Continues all day" with the whole event's range, and since it is the event itself it still edits, deletes and moves it. Like a middle day, it no longer stretches the hour window to midnight (#425).
- 03e1ba7: `WeekCalendarView`: in a phone-width day column (under about 52px, as a 390px phone's week view) two or three multi-day events' middle days now draw as one "N events continue" strip, as four or more always did, instead of strips a few px wide that were too small to press. A lone middle day stays a strip, and wider columns (a 1-day phone view, tablets, desktops) keep splitting two or three into strips (#441).
- 03e1ba7: `CalendarEventChip` and the continuation list: closing a popover no longer takes focus back to its chip when focus has already moved on by the time the hand-back runs. A press on another chip right after closing one (an automated test, or a very quick hand) used to open that chip's popover and then lose it, because the late hand-back focused the first chip, outside the new popover, which closed it (#463).

## 0.50.18

### Patch Changes

- 4884ccf: `WeekCalendarView` in light theme: today's day header now stands out from the other headers. Its fill used to be almost the same shade as the calendar around it (1.05:1 in the default theme); it is now the `--border` shade, and today's date is drawn in the main text colour so it stays readable on it. Dark theme is unchanged (#457).

  `WeekCalendarView`: the popover of a multi-day event's middle day now says when the whole event starts and ends, under a "Continues all day" line, e.g. "Mon 4, 8:00 PM – Thu 7, 8:00 AM" (24-hour when `use24h` is set). This also applies to events listed under the "N events continue" strip. Before, it only said "continues all day", and the narrow strip gave no other way to learn the range (#427).

  `WeekCalendarView`: in a 7-day view under about 220px wide the day header's 2-letter weekday label was clipped; below the width that label needs, only the date is drawn. The header's accessible name (e.g. "Wed 6") is unchanged (#420).

## 0.50.17

### Patch Changes

- 3b3e6f3: `WeekCalendarView` and `CalendarEventChip`: closing an event popover or a day's list (the "N events continue" strip, the sleep-zone markers) with Escape no longer scrolls the page. Focus still goes back to what opened it, but a whole-day strip on a phone, taller than the part of the page on screen, is no longer scrolled into view (#452).

  `WeekCalendarView` in light theme: the "N events continue" strip and the sleep-zone markers ("2 while asleep", "N outside hours") now darken on hover, to the `--border` shade, and only on devices that can hover, so a tapped one does not stay dark. In the default theme their hover colour used to match their resting one (#442, #453); in the CarsickYak theme they used to lighten slightly on hover and now darken too. Dark theme is unchanged.

## 0.50.16

### Patch Changes

- 5b078eb: `WeekCalendarView`: a selected "N events continue" strip that reaches the end of its scroll frame keeps the bottom side of its selection ring (#448), also while hovered; a hovered strip with keyboard focus keeps its focus indicator too. On a phone the continuation list opens where it shows every listed event whole: below or above the strip only where that side holds the whole list, else over the strip's visible part (#449). A phone strip or chip that a consumer's own scroll frame clips takes below or above only where the frame shows that edge of it, and opens over it from the top of the part the frame shows; only an ancestor that actually clips the trigger counts, not one outside a fixed or absolute panel's containing block, nor a `display: contents` wrapper (#447). The room below and above is still measured to the viewport, as before, so a popover there can cover a consumer's content beyond the frame, such as a header above it.

## 0.50.15

### Patch Changes

- 16ffeb1: `WeekCalendarView`: a day column with four or more multi-day middle days (#381) draws one "N events continue" strip in the strip lane instead of a strip each (#430). It opens a list of the events as chips, by each event's start then title, each opening its usual popover; Escape returns focus to each opener. The list opens beside the strip where either side has room for it, else below it, as the chip popover does (#206), so it stays inside a phone viewport. The strip takes the quarter a lone strip gets, grown to a 24px target up to half the column, draws a 1px `--muted-foreground` edge (3:1 or more on the grid in both themes), shows the chip's selection ring while any listed event is selected (", N selected" in its name; a Highlight outline in forced colours), and keeps the chip's forced-colours edge and focus bands.

  On a phone, a middle-day strip chip's popover and the continuation list open over their strip, from its visible top, where a strip taller than the viewport leaves no room below or above it (#445), instead of off-screen or a few px tall.

## 0.50.14

### Patch Changes

- 723611f: A selected `WeekCalendarView` chip that reaches the view's right edge or the end of the grid keeps its selection ring on all four sides. The view's scroll frame clipped the ring there (it sits outside the chip), in normal and forced colours: its right side in the last column, its bottom side on a chip ending where the grid ends (unless a fixed window's "outside hours" row follows the grid), both on a chip at that corner. A cut side is now drawn inside the chip's edge as the ring's own pattern: a 2px `--ring` line with a 1px page-colour stripe each side, so it reaches 3:1 on every event colour (3.77:1 light, 7.84:1 dark) and never reads as the focus ring. It paints under the chip's text, and while the chip has focus it sits inside the focus bands without crossing them at a corner. Forced colours draw it as a `Highlight` line inside the chip's edge. Chip size and layout are unchanged.

## 0.50.13

### Patch Changes

- 4fcb1b7: `CalendarEventChip` cluster buttons (quick edit, delete, complete, lock) keep their full 2px focus ring in forced colours where they meet the chip's edge: a focused button fills with `Canvas`, the chip's fill there, so the edge no longer shows through the ring and halves it. Normal colours are unchanged.
- 4fcb1b7: A selected `CalendarEventChip` now shows in forced colours: a 2px `Highlight` outline 1px outside its edge, where the selection ring sits in normal colours (forced colours drop the ring, a box-shadow). Keyboard focus on a selected chip thickens its inside edge to 2px, so rest, focus, selection and selection with focus all read apart. Normal colours are unchanged.

## 0.50.12

### Patch Changes

- 2f7624e: `CalendarEventChip` keeps a 1px `CanvasText` edge in forced colours, so a narrow chip or a multi-day continuation strip whose text is clipped stays visible against the Canvas fill. The edge is drawn on a pseudo-element, so every chip lays out as in normal colours, and `WeekCalendarView` overlay chips drop their extra outline there, so keyboard focus stays heavier than rest. Normal colours are unchanged.
- 2f7624e: `WeekCalendarView`: middle-day continuation strips are held to a 12px floor each, the strip lane growing past the left quarter up to half the day column; past that the strips split the half evenly, so three or more strips in a phone-width week column each keep an area of their own that a press reaches (#423).
- 2f7624e: `WeekCalendarView`: a multi-day timed event's middle day no longer grows the hour window to the whole day (#424). A view showing only middle days keeps `hourStart` / `hourCount`, and the continuation strip is drawn cut square to the grid's window, as `fixedWindow` cuts. First and last pieces still grow the window.

## 0.50.11

### Patch Changes

- 8beb130: `WeekCalendarView`: the middle day of a timed event spanning more than two days is now a strip down the left quarter of its day column instead of a chip covering the whole column, so you can still drag-create (or touch hold-create) events, clear a selection and swipe on that day. The day's own events lay out in the other three quarters, beside the strip. The strip shows no time; its name and popover say "continues all day" instead of "12:00–12:00 AM". The first and last days of the event are unchanged.

## 0.50.10

### Patch Changes

- e6ed463: `CalendarEventChip`: the default event popover shows the streak ("N-day streak" with a flame) under the time, so a one-line chip whose time line, and the streak on it, wraps away still shows it (#344). A one-line (under 30 minutes) chip's row is as many whole 12.5px lines as the chip holds (#345), so where two fit (25px at the default 10px text: a 15-minute chip at `hourHeight` 100, a 27-29 minute chip at the default 56, a chip listed in a sleep-zone popover) the time shows on line two; a time wider than the chip there is hidden, never cut, and a chip with no definite width still sizes to its title.
- e6ed463: `WeekCalendarView` day headers too narrow for the 3-letter label (about 240px with 7 days) now show a 2-letter label (Su, Mo, Tu, We, Th, Fr, Sa) chosen by a CSS container query, with the 3-letter name kept as screen-reader text, instead of clipping "Wed" mid-letter. Wider headers are unchanged.

## 0.50.9

### Patch Changes

- f5013d8: `WeekCalendarView` day-header buttons clip their label inside their own column, so "Wed" / "Thu" no longer spill over neighbouring headers at about 240px (#357).

## 0.50.8

### Patch Changes

- 41c9261: `MiniMonth` selected, in-range and marked days keep a cue in forced colours: a solid `CanvasText` border on the selected day, a dashed one on in-range days, and a `CanvasText` marked-day dot (forced colours repainted the fills and the `bg-current` dot as Canvas). Normal mode is unchanged.

## 0.50.7

### Patch Changes

- c340f01: `WeekCalendarView`: a recurring all-day event (`recurrenceDays`) now shows in the all-day row on every shown day its recurrence covers, expanded the same way as timed recurring events (from the series start, each occurrence keeping its day span), instead of only on its own dates. As with a timed series, an all-day event whose `recurrenceDays` leave out its own weekday is no longer drawn on its own date. Such a series with no occurrence in the shown days no longer keeps an empty all-day row open.

## 0.50.6

### Patch Changes

- 822cbc7: `WeekCalendarView`'s all-day row shows a multi-day all-day event on every visible day it covers (an exclusive local-midnight end belongs to the day before), as `MonthCalendarView` does.

## 0.50.5

### Patch Changes

- 412f91a: `WeekCalendarView` resize ghost now draws exactly the start and end a release would commit (fractional slots read off the local wall clock of the committed instants, so DST days match too): a sub-slot event, the #388 end-15min clamp and an unmoved press no longer show a ghost that differs from the result.

## 0.50.4

### Patch Changes

- 8a47107: `MonthCalendarView` selection moves by whole days keep each event's intended local wall clock across a skipped midnight, as `WeekCalendarView` does: offset-less text keeps its written time, `Z`/offset instants keep the time they are drawn at, and an all-day instant at its local day start moves to the target day's start.
- 8a47107: `WeekCalendarView`: a resize that ends where it began (a press-release on a handle, or a drag clamped back to the original edge) commits nothing. `onEventResize` is not called and `confirmLockedChange` no longer prompts for a no-op on a locked event. A resize that changes the event fires both as before.

## 0.50.3

### Patch Changes

- 26bbf98: `CalendarNavBar`: the Month select no longer shrinks below its full width on 382-414px phones. The selects' flex basis is now their natural width (16rem), so they wrap onto their own row where they do not fit beside Previous / Today, instead of clipping "September".
- 26bbf98: `WeekCalendarView`: a resize-start drag that moves holds the start at most 15 minutes before the event's real end, mirroring the end edge, instead of the start of the slot before the end's slot. A 10:00-10:10 event dragged and brought back now commits 09:55-10:10 (was 09:45-10:10), and a start dragged past a 10:25 end stops at 10:10 (was 10:00). Slot-aligned ends are unchanged (an 11:00 end still stops the start at 10:45), and the start never goes above the column day's 00:00.
- 26bbf98: `WeekCalendarView` selection moves (`moveByDays` and the events following a group drag) keep an offsetless local-text event's written wall-clock time: an event at a skipped local midnight (`2026-09-06T00:00:00` in America/Santiago, which parses to 01:00) now lands at 00:00 on its new day instead of 01:00. An all-day event stored as an instant at the first instant of its local day keeps the start of the target day. Other `Z` / offset times keep the local time they are drawn at, and every moved time is still emitted as a `toISOString()` instant (#390).

## 0.50.2

### Patch Changes

- caf9463: `WeekCalendarView` Shift+drag create fans out by local calendar day: each copy keeps the drawn wall-clock time on its own day, so in a zone whose DST change skips midnight (America/Santiago, 6 Sep 2026) an all-day copy still starts at its day's local midnight and a timed copy keeps its drawn time instead of inheriting the first day's shifted hour. Copies are emitted as the same offsetless local text a single-day create emits. An all-day range that wraps past midnight now creates one non-overlapping day per counted event, matching the form's "Creates N events".
- caf9463: `WeekCalendarView`: a recurring multi-day instance that starts before the shown range now draws its continuation on the shown days it covers (a weekly Fri 20:00 to Mon 08:00 series shows Sunday and Monday morning in the following week). The look-back is the instance's own day span, an instance before the series start still draws nothing, and the continuation stays read-only and selects the base event.
- caf9463: `WeekCalendarView`: a press and release on a resize handle that never leaves the slot under the pointer (jitter included, even where the 6px handle straddles two slots) now commits the event unchanged, for either edge and any length (a 10:00-10:10 event no longer becomes 09:45-10:10 from a start-handle press, or 10:00-10:15 from an end-handle press). A resize-end drag on an event ending on a later day that moves and comes back to the column bottom now ends the event at that day's midnight instead of keeping the later-day end.

## 0.50.1

### Patch Changes

- 0b460ee: `WeekCalendarView`: the hour label for hour 24 (end of day) read "12pm" in 12-hour mode; it now reads "12am", and "24:00" in 24-hour mode. Hours 0-23 are unchanged.
- 0b460ee: `WeekCalendarView`: a timed event spanning more than two days now draws a full-day continuation chip on each middle day (midnight to midnight, read-only like the end-day continuation), so a Mon 20:00 to Wed 08:00 event shows on Tuesday. Under `fixedWindow` that middle-day part is drawn through the window with both edges cut. Days are stepped on the local calendar, so a DST day is still one continuation.
- 0b460ee: `WeekCalendarView` no longer draws a recurring series on displayed days before the event's original start date (visible with `weekAlign="date"`).

## 0.50.0

### Minor Changes

- 29585e9: `WeekCalendarView` gains `onExpandedDayChange(date: Date | null)`: it reports the day-header expansion (a header click or clear, a nav select, and every reset: prev / next / today / swipe, or `expandedDate`, `dayCount`, `weekAlign` or `date` moving the range). It never fires on the initial render, on a repeat of the same value, or for a parent-driven `expandedDate` alone.
- 29585e9: `WeekCalendarView` with `fixedWindow`: events wholly outside the window, which are not drawn on the grid, are now reachable. Each day with such events gets a marker above the grid (before the window) or below it (after), reading "N while asleep" where that side is sleep (outside the `dayWindows` union, or where the sleep band reaches the edge) and "N outside hours" otherwise. The marker is a button named by the count, the edge and the day ("2 while asleep before 7am on Monday 4"); it opens a list of those events as chips with the same popover actions as on the grid (edit, delete, lock, complete). In a narrow column the marker shows the icon and the count. Deleting a listed event keeps focus in the list, and deleting the day's last one moves focus to the day header. No new props.

### Patch Changes

- 29585e9: `EventCreateForm` all-day creates always emit an end after the start: start is the local midnight of the first day and end is the exclusive local midnight after the last day (an overnight range covers two days). The "New activity…" request keeps the drawn timed bounds, so with All day ticked an overnight drag (23:00 → 01:00) now reports the next day's 01:00 end instead of an end before its start. Timed overnight behaviour is unchanged.
- 29585e9: `CalendarNavBar`: where the Day / Month / Year selects and the next button do not fit beside the previous / Today buttons (toolbar under about 348px, so 360 and 320px phones), they wrap together onto their own row and the Month select keeps room for "September" (was clipped to "Se" at 360px and empty at 320px, failing axe `target-size`). Plain flex-wrap, no container query, so the bar keeps its content width in any shrink-to-fit parent. Tab order still follows the visual order. Toolbars from about 348px to 381px (viewports about 382-415px, including 390 and 412px phones) still show one row with a clipped long month name (the #356 behaviour), and 390px is unchanged.
- 29585e9: `WeekCalendarView`: a resize no longer emits an inverted event. The end edge stops one slot after the start and the start edge one slot before the end, and the ghost follows the clamp.
- 29585e9: `WeekCalendarView`: the narrow-column cascade's title floor follows the chip's computed font size and its title's claim (2.15em, 2.4em for an emoji-first title) instead of a fixed 28px, still 28px until measured. The covered-chip touch path (expand the day header) is documented.

## 0.49.2

### Patch Changes

- 99a79c8: `CalendarNavBar` (the `WeekCalendarView` toolbar) fits a 390px viewport: the Month select shrinks instead of pushing the next button past the right edge.
- 99a79c8: `WeekCalendarView`: in controlled mode (a `date` prop) the Day/Month/Year select widens its column only once `date` arrives at the chosen day, so a parent that ignores or rejects `onDateChange` leaves the grid plain. The echo contract: `date` arriving as the selected local day, or as the first day of the range that holds it (in a Sunday-first 7-day week, its Sunday: the `onWeekChange` value), widens; any other date, including a UTC-midnight round trip in negative-offset zones, does not, and neither does a select that leaves `date` unchanged.
- 99a79c8: `WeekCalendarView`: a resize to the end of the day, or a create drag to the bottom slot, emits the next day at `T00:00:00` instead of `T24:00:00`, matching a move to the same instant. An event ending at midnight of a later day now reaches the bottom of the grid in the resize and recurrence ghosts, and its end-handle drag starts there, instead of reading its end as slot 0. A controlled `createRequest` from midnight to the next midnight now opens as a 24-hour event instead of a zero-length one.
- 99a79c8: `WeekCalendarView` keeps a title on overlapping events in a narrow day column: where splitting a group into side-by-side columns would leave a chip too narrow for its title (about 28px, e.g. a 7-day week on a 390px phone), the group cascades instead. The first event keeps the column and each later one is drawn over it, at least as wide as a title needs and clear of the first one's title start. The view measures each day column (before paint, and again on resize); in a column wide enough for the split (a 640px grid or wider for a same-start pair) layout is unchanged.
- 99a79c8: `WeekCalendarView`: the hour window is capped at midnight whatever its source (`hourStart` / `hourCount`, the `dayWindows` union, or the sleep window): its start at 23 and its count at `24 - start`. A move dragged to the bottom of a `hourStart={20} hourCount={8}` grid, or of a `dayWindows` union whose `sleep` passes 24, no longer emits a `NaN` ISO string.

## 0.49.1

### Patch Changes

- 75d6759: `CalendarEventChip` drawn clipped by `WeekCalendarView` `fixedWindow` now picks its one-line or tall layout from the span drawn, not the event's full duration, so a long event clipped to a sliver no longer loses its second line to `overflow-hidden`. Unclipped chips are unchanged.
- 75d6759: `WeekCalendarView`: the default and header-click column templates use `minmax(0, 1fr)` / `minmax(0, 3fr)` tracks, so a long `truncate` all-day title no longer widens its column in the all-day row and misaligns it with the header and hour grid at narrow widths.
- 75d6759: `WeekCalendarView`: a day-header expansion now clears when `expandedDate`, `dayCount` or `weekAlign` change, or `date` moves the visible range, so the app's `expandedDate` is never contradicted by a stale header click.
- 75d6759: `WeekCalendarView`: moving a chip so its start would land above 00:00 no longer emits an invalid `NaN` event. The start clamps at 00:00 of the target day, the duration is kept, and the move ghost shows the clamped position.

## 0.49.0

### Minor Changes

- 17bb116: `WeekCalendarView` `expandedDate?: string` (`YYYY-MM-DD`, matched on each column's local day): at `dayCount` 7 and 3 that day's column is about twice as wide as the others, which shrink equally, and no column goes below 40px (on a narrow grid the others hold at 40px and the widened one takes the rest). The day headers, all-day row and hour grid share the widths, and chips, overlap layout and pointer hit-testing follow the real column boxes. Absent, out of range or at another `dayCount`, the output is unchanged. A clicked day header's own expansion still wins while it is open.
- 17bb116: `WeekCalendarView` `fixedWindow` (#338): holds the grid to exactly `hourStart`..`hourStart + hourCount` (or the `dayWindows` union). Timed events no longer grow it; an event crossing an edge is drawn clipped, its cut edge square and without a resize strip, and stays clickable and draggable (its drag ghost is clipped too); one wholly outside is not drawn. Overlap is laid out on the clipped spans. Default `false` renders exactly as before.

## 0.48.0

### Minor Changes

- ab85a12: `WeekCalendarView` `weekAlign?: 'sunday' | 'date'` (default `'sunday'`, unchanged). With `'date'` a 7-day view starts on the anchor date itself instead of its Sunday (a Saturday anchor shows Sat..Fri): the nav bar steps 7 days, swipe stays off, and `dayWindows`, the today marker and recurrence days follow each column's real weekday. `onWeekChange` still emits the Sunday of the first displayed day. `CalendarNavBar` takes the same `weekAlign`: with `'date'` at 7 days, Today is disabled only when `currentDate` is today.

### Patch Changes

- ab85a12: `CalendarEventChip`: a one-line (under 30 minutes) chip gives its title the room first. The start time joins the line only where the whole title fits beside it; otherwise it wraps out of view (it stays in the accessible name and the popover) and the title, alone on its line, ellipsizes only if it still doesn't fit. Short chips no longer read "N… 10:00". Tall chips are unchanged.
- ab85a12: `CalendarEventChip`: the text-less band and the resting-lock / title-reserve band are now exact complements (`not (max-width: …)`), so exactly one applies at every fractional width in every engine; before, Chromium's 1/64px query tolerance could match both for one step.
- ab85a12: `FeedbackWidget` capture: while a screenshot renders, html-to-image's own resource and stylesheet fetches and its stylesheet `console.error` lines (which name the URLs it fetched or read) are left out of the network and console buffers, as are fetch error warns that name a URL. The app's own requests and console lines during the capture are still recorded, except an init-less fetch of one of those exact stylesheet URLs and a line in exactly one of those library shapes (#328).
- ab85a12: `MiniMonth` day, previous and next buttons draw the calendar's two inset focus bands (1px `--ring`, 2px text colour) instead of a plain `--ring` ring, which was invisible on the selected day in dark (ring equal to the `bg-primary` fill) and faint in light.
- ab85a12: `WeekCalendarView`: a drag- or tap-create that starts inside sleep hours (outside a `dayWindows` wake..sleep window, or outside `sleepEnd`..`sleepStart`) now opens the create form like anywhere else instead of being silently dropped. The sleep band is still drawn and chips in it are unchanged.

## 0.47.8

### Patch Changes

- d9ec237: `FeedbackWidget`: while `captureFeedbackScreenshot` runs, the feedback console capture leaves out html-to-image's own fetched-resource warns (`Resource "<url>" not found`, `Failed to fetch resource: <url>`), so a URL the screenshot library fetched never reaches a report. The browser console still shows them. Only one-string warns in exactly those two shapes are left out, and only during the screenshot (an app's own warn in the same shape then is dropped from the report too); every other console line is captured as before.

## 0.47.7

### Patch Changes

- 605c516: `MonthCalendarView`: under forced colours, where the `bg-primary` disc is dropped, today's day number keeps a visible marker: a 2px `CanvasText` border, with the focus outline moved to just outside it so focus still reads against the marker. Normal mode is unchanged (the border is forced-colours only, so #301's inset focus bands stay on the disc's edge).
- 605c516: `PopoverContent` and `HoverCardContent`: under forced colours (Windows High Contrast) an open box no longer draws an always-on outline beside its border. Their bare `outline-none` (Tailwind 3: a transparent outline on every instance, which forced colours repaint) is now a transparent outline on `:focus-visible` only, so a popover the keyboard focuses itself still shows one. Normal mode is unchanged in both themes.

## 0.47.6

### Patch Changes

- 7cf4282: `MonthCalendarView`: the "+N more" popover rows get the same two-band focus ring as a pill, and the today day-number button swaps its `--ring` ring (1:1 against the `bg-primary` disc in dark, 1.49:1 in light) for those bands, so every focusable shows a 3:1 indicator in both themes.
- 7cf4282: `Sidebar` reads its stored collapsed preference after mount, so a stored `true` no longer mismatches the server render on hydration (it still starts collapsed below `md`), and a toggle still applies and fires `onCollapsedChange` when the preference write throws. `useMatchMedia` and `startBrandHandoff` no longer throw where `window.matchMedia` is missing (jsdom).

## 0.47.5

### Patch Changes

- 69ae8a2: `MonthCalendarView` pills no longer raise the browser's context menu after a touch long-press selects them (a keyboard context menu still works).
- 69ae8a2: Focus stays visible under forced colours (Windows High Contrast) at the remaining `outline-none` sites, whichever Tailwind major compiles the classes (#308): every `focus:outline-none` (`Badge`, `Sheet` close, `DataTable` sort / expand / page-size controls, `ActionConfirmCard` input, `TimeInput`, `NumberInput`, `PaginationControl`, `SelectTrigger`, `NavigationMenuTrigger`, `DatePicker` caption, `RadioGroup` item) is the same transparent 2px outline in standard `focus:` utilities. `SelectItem` and `NavigationMenuLink` outline only the focused item, `CommandItem` only the selected one (cmdk keeps focus in the input), the `CommandInput` row outlines itself while its input has focus (the input drops its own only in forced colours with `:has()`, so a consumer's focus outline on it still draws), and the `ResizableHandle` keeps a `focus-visible:` outline. Popover and hover-card content are unchanged; under Tailwind 3 their bare `outline-none` still draws an outline around an open popover in forced colours (#318). No change outside forced colours.

## 0.47.4

### Patch Changes

- 53a20ef: Focus indicators stay visible under forced colours (Windows High Contrast) whichever Tailwind major compiles the classes (#293): every `focus-visible:outline-none` became a transparent 2px outline spelled in standard utilities (`focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:outline-offset-2`; Tailwind 4's `outline-none` is `outline-style: none`, which forced colours cannot repaint), so a consumer's own `focus-visible:outline-*` colour passed through `className` still wins. A consumer that overrides only the outline style and colour now keeps the library's 2px width and 2px offset unless it also passes `outline-<width>` / `outline-offset-<n>`. `DropdownMenu` / `ContextMenu` items outline only the focused item. `CalendarEventChip` focus polish (#294): in forced colours the root draws the outline inside its edge, clear of the title; browsers without `:has()` get the focus bands on the trigger; the cluster button in the top-right corner follows the chip's radius.
- 53a20ef: `CalendarEventChip`: the click that ends a touch long-press select is swallowed wherever it lands, so it no longer opens the popover of the event that the selection toolbar shifted under the finger (#280). The next tap opens a popover as before. `MonthCalendarView` pills swallow the long-press release click the same way, so the pressed pill stays selected instead of being cleared or toggling another pill (#309).

## 0.47.3

### Patch Changes

- 1bbb931: `WeekCalendarView` drag ghost: the label and frame no longer use opacity, so the ghost text keeps its full contrast (the dimmed ghost measured 2.2:1 on named colours, 4.2:1 on a light custom colour). The dashed border is drawn in the ghost's text colour, so it stays at least 4.5:1 against the fill for any event colour and the preview still reads as a ghost.
- 1bbb931: `MonthCalendarView` event pills draw the same focus ring as a calendar chip: two inset bands, 1px of `--ring` at the edge (3:1 on the page) and 2px of the text colour inside it (4.5:1 on the fill), for named and `colorHex` pills alike. The `--ring` ring it replaces measured 1.25 to 2.49:1 against named pill fills. A selected pill keeps its outset ring while focused. In forced-colours mode Tailwind 3 consumers get an outline inside the pill.
- 1bbb931: `CalendarEventChip`: fix the 0.47.2 narrow-chip regression (#297). A chip in a `WeekCalendarView` shows its title wherever a first letter and an ellipsis fit, so ~27px phone overlays show "W…" again instead of a blank colour block: the title claims 2.15em (the widest letter plus ellipsis across common sans fonts), and under that much content box the trigger reaches 2px into each side padding. A locked chip's resting lock gives way to the title where the title fits but not beside the lock (it stays in the popover and ", locked" stays in the name), so a 41px locked chip shows its title. Only a chip too narrow for a letter and an ellipsis is a colour block. The thresholds are in em, so they follow a consumer `className` that changes the chip's text size, and a title starting with an emoji claims room for the emoji and an ellipsis (2.4em) instead of showing a lone ellipsis.
- 1bbb931: `WeekCalendarView` overlap layout measures event spans in local wall-clock minutes, as the grid draws the chips, so on a DST-change day two events in the repeated 1 AM hour are set side by side instead of drawn on top of each other. Minute-aligned events on other days lay out unchanged; spans are measured in whole minutes, as the grid draws them.

## 0.47.2

### Patch Changes

- ff845fc: `CalendarEventChip`: a keyboard-focused chip shows its focus ring on all four sides (#288). The ring was drawn outside the trigger, inside a chip root that clips its text, so only its left and right bars showed. It is now two bands inside the chip's own edge, drawn by the root while its trigger has `:focus-visible`: 1px of `--ring` (3:1 on the page in both themes) then 2px of the text colour (4.5:1 on the fill, named colour or `colorHex`). The cluster buttons draw the same bands on themselves. The selected ring, the overlay chip's 1px edge and chip geometry are unchanged; under forced colours an inset outline shows instead (consumers compiling with Tailwind 3; on Tailwind v4 `outline-none` is `outline-style: none`, a library-wide gap tracked separately).
- ff845fc: `WeekCalendarView`: a grid chip too narrow for its title's first letter and an ellipsis (the title's 2em claim; 20px inside the chip's padding, 36px for a locked chip, whose title keeps 16px for the resting lock) renders as a colour block with no text, so a phone week never shows a cut glyph. The text is clipped away `sr-only` style by a container query, so the trigger keeps its accessible name, opens its popover, and keeps its overlay edge and focus ring. The resting lock hides only on a chip under 14px, where its icon would be cut. Desktop layout is unchanged; a `CalendarEventChip` outside a container renders as before (#289).

## 0.47.1

### Patch Changes

- 75e2410: `WeekCalendarView`: a chip drawn over another event has a 1px outline in the page background (`--background`), so a nested event stays its own event on a same-colour host, with or without `colorHex`; side-by-side chips are unchanged. `CalendarEventChip` at narrow widths keeps the title (at least its first letter and an ellipsis) and shows the start time whole or not at all, never cut mid-glyph; the time stays in the accessible name.

## 0.47.0

### Minor Changes

- fc99925: `CalendarEvent.colorHex` (#277): an optional per-event colour, `#rgb` or `#rrggbb`, that wins over `color` when valid. Only the background is needed: the text is black or white, whichever has the higher contrast on it, so it always reaches at least 4.5:1. An invalid value is ignored and the event falls back to `color`. It reaches `CalendarEventChip`, `WeekCalendarView`'s all-day row and drag ghosts, and `MonthCalendarView`'s pills; nothing inside a custom-coloured chip sets its own text colour or dims text with opacity. A custom chip's focus rings (trigger, cluster buttons, month pill) are drawn inset in its text colour. A named colour replaces a custom one: a swatch picked in the chip's edit form (none is preselected while `colorHex` shows), or an `editSelected` patch with `color` and no `colorHex`, emits `colorHex: undefined` explicitly. `ColorSwatchPicker`'s `value` is now optional (absent: no swatch selected).
- 63675d4: `WeekCalendarView` stays readable when packed (#268): a long event keeps its full width; an event starting inside it is drawn on top (later starts on top), and only events starting within 30 minutes of each other share columns. Each event is held to a width floor of a quarter of the column (1/n where more than four drawn spans overlap at once). An overlay never covers the leftmost sixth of an event it overlaps, where the title starts, and enters its left third only when held at its width floor. Chips are at least 15 minutes tall. `CalendarEventChip`: events under 30 minutes render on one line (title and start time), every grid chip shows its start time, and titles sit at the top. The on-chip cluster shows on hover/focus only on chips with room for it beside the title (never on chips under 30 min); otherwise actions go through the popover. A fixed event's lock shows at rest: the cluster's lock button where the cluster fits, else a resting lock icon. Touch reaches complete and lock through the popover's 44px buttons. Room is read from a container: `WeekCalendarView` makes each chip an inline-size container through its `className`; a chip rendered outside one sizes and shows its cluster from `sm` up as before.

### Patch Changes

- 39e6116: `FeedbackWidget` screenshots no longer fail when an `<img>` can't be fetched (the image draws blank), and a capture that still fails is warned by name in the console.
- 4f5109e: `WeekCalendarView`: the after-midnight continuation chip of an overnight event no longer uses `opacity-70`, which dropped its white text to about 3.1:1 (axe color-contrast failed in both themes). Its 12:00 AM time line already shows the continuation.
- b918b56: `WeekCalendarView`: the hour window grows to hold every timed event on the shown days (#269). Its start drops to the earliest event's start hour and its end rises to the latest event's end hour (24 for an event running past midnight; never short of a chip's 15-minute minimum height). An event before `hourStart` or after the window's end now renders at its real time instead of being pinned to the top or drawn off the grid. All-day events never extend the window, and an event ending exactly at midnight no longer leaves an empty chip at the top of the next day. Chips are placed by local wall-clock time, like the hour labels, so they no longer sit an hour off after a DST change; an event with an unparseable end no longer empties the grid; and two short events just before midnight are laid out side by side where they are drawn.

## 0.46.0

### Minor Changes

- a0aa3aa: `WeekCalendarView` `hoverShrinkCreate` (default off, needs `onEventCreate`): hovering the right edge of an event chip with a mouse or pen shrinks it to 70% of its column slot so the freed area takes a normal drag-create; touch is unchanged and reduced motion resizes instantly. `CalendarEventChip` `onEdgeHover` renders the `aria-hidden` right-edge strip it listens on. The strip is pointer-only and not focusable (keyboard access to chips is unchanged); a keyboard user creates beside a chip through the existing controlled `createRequest` path (an app-side "New event" control), same as before.

## 0.45.0

### Minor Changes

- ae3c405: Add `FeedbackWidget` (owner-only Report button: screenshot of the visible viewport via `html-to-image` at `min(devicePixelRatio, 2)` (`screenshotScope="page"` for the whole page), redacted fetch/XHR and console capture, title / description / expected-vs-actual form) and the server-only `@crawfordyoung/ui/feedback-server` entry: `createFeedbackHandler` files a GitHub issue through a GitHub App (RS256 JWT via `node:crypto`, cached installation token), commits the screenshot to a `feedback-assets` branch, and takes the admin check, rate limit and validation from an app `adapter` passed beside the `config` (object or thunk): the admin check runs first and a non-admin gets a bare 404 even when the config is missing or invalid. Issue creation retries once without labels on a label-related 422; any other 422 answers 502. `feedbackConfigFromEnv`, `isAdminEmail` and `feedbackErrorResponse` cover the `FEEDBACK_*` env contract and route responses. `html-to-image` is a regular dependency, loaded lazily on first capture. Redaction runs in linear time and is best-effort defence in depth (keep the issue repo private): credential-named JSON keys are found by their local shape at any depth, including JSON inside JSON strings that never close or don't parse; bodies and console lines are redacted whole before they are cut to `bodyLimit` (clamped to 7,900); URLs are cut to 2,000 characters and `data:` URIs to their MIME type; the patched `console.error` / `console.warn` never throw. `onSubmit` must settle (give it a timeout): the dialog can't be closed while sending.

## 0.44.0

### Minor Changes

- 879971c: Calendar views for Day / 4-day / Week / Month (company-ops#33). `WeekCalendarView` gains `dayCount` (1–7), a controlled `date` + `onDateChange`, `hideNav`, touch `swipeNavigation`, and Ctrl/Cmd multi-select (`selectedEventIds`, `onSelectedEventIdsChange`, `selectionToolbar`; dragging a selected event moves them all). New `MonthCalendarView` (event pills, "+N more" popover, `onDayClick`), `MiniMonth`, and `CalendarViewSwitcher`. `CalendarNavBar` takes `stepDays`; `CalendarEventChip` takes `selected` and `onSelectToggle`; `useEventSelection` is exported. Both views take an opt-in `confirmLockedChange(ctx: LockedChangeContext)` (sync or async) that a move, resize, edit or delete touching locked events must pass; without it locked events are skipped by selection actions and group drags (`moveByDays` included), and `CalendarEventChip` gains `allowLockedDrag`. Drag-to-create on empty cells: a plain drag creates one day, Shift+drag creates a separate one-off event on each dragged day (same time range, `onEventCreate` once per day, no recurrence fields; a weekly repeat is the app's choice). With `confirmLockedChange`, a locked chip's popover Edit and Delete go through it too (`'edit'` / `'delete'`).

## 0.43.0

### Minor Changes

- 024b5bf: `CalendarEventChip` shows a resting lock icon on a locked chip below `sm` and on coarse pointers, where the quick-action cluster is hidden. `ColorSwatchPicker`, `TaskTimeFields` and `TimeInput` accept `aria-labelledby`, `aria-invalid` and `aria-describedby`.

## 0.42.0

### Minor Changes

- 7b6daeb: Add the `--accent-text` (`text-accent-text`) WCAG AA accent text token and fix token and component contrast across the default and CarsickYak themes:

  - **New token `--accent-text` / `text-accent-text` (#230):** `4 120 87` (emerald-700, >=4.99:1 on light surfaces) in light mode and `16 185 129` (matching `--accent`, >=5.87:1 on dark surfaces) in dark mode. Consumers (`InstrumentTuner`, `portfolio-website`) can drop local `emerald-700` contrast overrides.
  - **Default theme WCAG AA / 1.4.11 fixes:** dark `--destructive-text` raised to `248 113 113` (red-400, >=6.0:1 on dark surfaces and `/10` tints), `--info-foreground` set to `0 0 0` (7.58:1 on `--info` in both modes), and light `--ring` darkened to `5 150 105` (emerald-600, >=3.43:1 on light surfaces).
  - **CarsickYak theme contrast (#224):** darkened light `--muted-foreground` (`78 88 82`, 4.89:1 on `--surface-raised`) and lightened dark `--muted-foreground` (`196 189 174`, 5.12:1 on pine `--surface-raised`); added light and dark `--accent-text`, `--*-text` feedback tokens, and tuned `--chart-1`/`--chart-3`/`--chart-5` (>=3.0:1 on `--muted`), with every base override redeclared in `.theme-carsickyak.dark`. `carsickyak-site` can drop local contrast overrides.
  - **`Alert` (#231), `FormMessage`, and `ListRow` (#201):** toned `Alert` variants now lift any nested `<p>` (`AlertDescription`) to `foreground` and scope links / link buttons to their tone-text colour (consumers such as `InstrumentTuner` can drop local `zinc-600` body and `red-700` link overrides); `FormMessage` switches from `text-destructive` to `text-destructive-text`; `ListRow` drops the obsolete `#200` hover/current meta lift workaround now that `--muted-foreground` clears AA on `--surface-raised`.

### Patch Changes

- c996e2d: Component accessibility and runtime fixes:

  - `Checkbox`: scope checkmark and indeterminate dash `stroke-dasharray`, `stroke-dashoffset`, and `animate-draw-check` under `motion-safe:` so marks render immediately with `stroke-dashoffset: 0` under `prefers-reduced-motion: reduce`.
  - `Toaster`: pass `className={cn('toaster group', className)}` to Sonner so `group-[.toaster]:*` theme classes activate while preserving caller `className`.
  - `CommandDialog`: nest sr-only `DialogTitle` and `DialogDescription` inside `DialogContent` for proper Radix Dialog wiring and clean closed DOM.
  - `TokenChip` and `ActionConfirmCard`: replace hardcoded status/tone colors with semantic `text-warning-text`, `text-destructive-text`, `text-success-text`, and `text-info-text` tokens (plus AA-safe goal and light success badge tints); add `aria-label` on `ActionConfirmCard`'s deny reason input, `focus-visible` rings on interactive buttons, and always render the `entityType` badge even when `date` and `time` are omitted.
  - `Combobox`, `DatePicker`, `DateRangePicker`, and `PaginationControl`: add explicit `type="button"` on all non-submit buttons.
  - `ChatPanel`: cap width with `max-w-full` for narrow mobile viewports, mark closed off-screen panel `aria-hidden` and `inert`, close on `Escape` when open, and raise the close button hit target to 36×36px with a `focus-visible` ring.
  - `DataTable`, `SleepToggle`, `DatePicker`, and `TaskTimeFields`: replace static DOM IDs (`page-size-select`, `sleep-toggle`) with `React.useId()` and forward optional `id` through `DatePicker` so `TaskTimeFields`'s `Date` label associates with the date trigger button.

## 0.41.1

### Patch Changes

- 5979102: `DataTable` "No results." row spans the visible leaf columns (grouped column defs counted top-level groups) and sticks to the start of the scroll frame, so the message is readable in a table wider than its frame, with or without a pinned first column.

## 0.41.0

### Minor Changes

- c56ab84: `AgentNodeRing` takes `haloWidth`, the needs-you halo's width and gap in px (default 2, unchanged). On a zoomable canvas, pass `screenPx / zoom` to keep the halo visible when zoomed out. At 1/3 zoom, `haloWidth={6}` keeps it 2px on screen where the default shrinks to about 0.7px. It applies to the `root`, `default` and dense sizes; the dense focus outline is unaffected.
- 12030aa: `AgentNodeRing` takes `interactive={false}`, which renders the same node as a plain `<div>` instead of a `<button>`: `role="group"` instead of a button, no `aria-pressed`, not in the tab order, identical size and look at every size and state. The name, state, context and detail still read as its text. Click and focus props (`onClick`, `tabIndex`, `disabled`) are rejected by the types on the static variant, and with a literal `interactive` the `ref` is typed per variant (`HTMLButtonElement` or `HTMLDivElement`). A runtime `interactive={flag}` compiles with the props both variants accept and a ref of either element type. `selected` draws the ring and adds "selected" as text on a static node. `ComponentProps` / `ComponentRef` of `AgentNodeRing` resolve to the button variant. Use it for a node with nothing to open.
- c455037: `DataTable` columns take `meta: { pinned: 'left' }` to keep the first column in place while the table scrolls sideways, with an opaque background and a divider, tree expander and level text included. `meta: { className }` adds classes, such as a width, to a column's header and body cells. The new `DataTableColumnMeta` type describes both. Existing tables are unchanged.
- 300d4da: `ToggleGroup` now uses `@radix-ui/react-toggle-group` 1.2 and its roles: `type="single"` renders a `radiogroup` (items stay `radio` with `aria-checked`), and `type="multiple"` renders a `toolbar` (items are buttons with `aria-pressed`). Both used to render `role="group"`. If your tests or selectors query the group role (for example `getByRole('group')` on a touch rail), switch to `radiogroup` or `toolbar`.

### Patch Changes

- dcba2b0: Calendar accessibility (#222): `CalendarEventChip` cluster buttons (quick edit, quick delete, mark complete, lock) are 24×24px targets around unchanged 12px icons, so they pass axe `target-size` (WCAG 2.5.8); the title reserves 24/48px idle and 72/96px on hover to match. Below `sm`, and on touch (coarse-pointer) devices at any width, the chip renders no cluster, so a tap anywhere opens the popover, which now also carries the lock action (named by `lockLabel` / `unlockLabel`) when `onToggleLock` is wired. `TimeInput` steppers are at least 24px wide. The `WeekCalendarView` current-time label uses `accent-subtle-foreground` in the light theme (2.53:1 → AA); dark is unchanged.
- 131f62f: `CalendarEventChip`'s lock button no longer sets `aria-pressed`. It is an action button whose name says what a press does ("Lock event" / "Unlock event", or your `lockLabel` / `unlockLabel`). The pressed state on top of a state-dependent name made screen readers announce the state twice ("Unlock event, toggle button, pressed"). Tests that asserted `aria-pressed` on this button should assert the name instead.
- 491715c: Overlays no longer animate when the viewer has `prefers-reduced-motion: reduce`. `Popover`, `DropdownMenu`, `ContextMenu`, `Select`, `NavigationMenu`, `HoverCard`, `Dialog`, `AlertDialog`, `Sheet` and `Tooltip` now apply their open/close animations only under `motion-safe:`, and so do `Accordion` and `Collapsible` for their height animation. Before, a `data-[state=…]:animate-in` class outranked `motion-reduce:animate-none` on CSS specificity, and the dialogs and sheet had no reduced-motion rule for animations at all. Nothing changes without a reduced-motion preference.

## 0.40.0

### Minor Changes

- 6b08278: `CalendarEventChip` and `WeekCalendarView` take `lockLabel` / `unlockLabel`, the lock button's accessible name while an event is unlocked / locked, so an app can call the flag something else (e.g. "Mark fixed"). Defaults stay "Lock event" / "Unlock event".

### Patch Changes

- 209f421: `CalendarEventChip`: the event popover stays inside the viewport at phone width. When neither side of the chip has room for the 288px panel, it opens below the chip instead of off-screen; with room beside the chip it opens to the right as before. Its width is also capped to the viewport.
- f5cca92: Light theme: `--muted-foreground` darkens from `113 113 122` to `111 111 120`, so muted text on a `--muted` surface (inactive tab pills, chips, kbd) reaches WCAG AA: 4.53:1, up from 4.40:1. Dark theme unchanged. Apps that overrode the colour to get past AA (for example InstrumentTuner#42) can drop the override.
- b3fbb84: Consumers that never render charts no longer ship recharts or react-resizable-panels. The build now emits one chunk per component, and `dist/index.mjs` only re-exports them, so a bundler drops the components a consumer never imports, along with their dependencies. In a Next 16 app importing only `Button`, `Card` and `Badge` through a `'use client'` re-export of the whole package, client JS goes from 493 KB to 186 KB gzip. Nothing to change on the consumer side: the package entry points, types and export names are the same.

## 0.39.0

### Minor Changes

- 434d111: Add `LiveFeed` and `FeedEventRow` (#191, for edge-deck#2), and `ListRow` `size="touch"`.

  - `LiveFeed`: a scrolling `role="log"` of live items, newest at the bottom. It follows new items with an instant jump while the viewer is at the end; scrolling up stops following and shows a "Back to live" pill (`backToLiveLabel`, `size="touch"` for a 96px target) that scrolls back (smoothly, or instantly under `prefers-reduced-motion`), resumes following and focuses the log. New items are announced (`aria-relevant="additions"`); ages are not re-announced. `onFollowChange`, `threshold`, `viewportProps` (spread onto the log); `aria-label` / `aria-labelledby` name the log.
  - `FeedEventRow`: kind `icon`, `name`, `detail` and a relative age from `timestamp` (`Date` or ISO string) in a `<time dateTime>`, refreshed every second from one shared clock. The ticking age is `aria-hidden`; screen readers get the fixed local time ("at 2:03 PM"), so it is never re-announced. Both are filled in on the client only, so server renders are stable. Built on `ListRow` (`size`, `action`, `asChild`).
  - `ListRow` `size="touch"`: 96px main hit area, larger type, 32px leading icons.

## 0.38.0

### Minor Changes

- 6d12d1b: Add `ListRow` and a `Button` `xs` size (#138). `ListRow` is a compact list row for popover lists: `leading` status, label (children), trailing `meta` and `action` slots. `ref`, `className` and other props land on the root row, so a hover or current-row background spans the action; for a current row, put `aria-current` on the `asChild` button or link and style the row with `has-[[aria-current=true]]:`. Interactive rows pass a `<button>` or `<a>` via `asChild`: it keeps its own props, becomes the focusable main hit area, and `action` renders as its sibling, so interactive elements never nest. `Button` `size="xs"` is a 28px in-row action (`text-xs`, 14px icons). `Badge` now forwards its ref (to the `div`, or to the `asChild` element), so a count badge works as a `PopoverTrigger` child on React 18 as well as 19.

## 0.37.0

### Minor Changes

- 30d64e1: Export `FilterChip` and `ChartLegend` (plus `FilterChipProps`, `ChartLegendProps`, `ChartLegendItem`, with `color: ChartToken` 1..6 per entry) from the package entry. `Badge` no longer wraps its label when squeezed (`whitespace-nowrap`).

### Patch Changes

- 6d4f924: Stop library base CSS from overriding consumer utilities (#186).

  - `styles.css`: the universal reset (`box-sizing`, `border-color: rgb(var(--border))`) and the `body` defaults now sit in the `base` cascade layer instead of being unlayered. Unlayered CSS beat every layer, so in Tailwind v4 apps it overrode each `border-*` colour utility. The reset is scoped as `html *` so its `--border` default outranks Tailwind v4's preflight whether `styles.css` is imported before or after `tailwindcss`.
  - `cyUIPreset`: `borderColor.DEFAULT` is `--border`, so under Tailwind v3 (whose unlayered preflight now always wins over the layered reset) uncoloured borders keep the library colour. It adds no utility class. Tailwind v3 apps that use `styles.css` without `cyUIPreset` (unsupported) now get preflight's default border colour.
  - `CommandItem`: disabled styles use `data-[disabled=true]:`. cmdk renders `data-disabled="false"` on enabled items, so the old presence variant faded every item and disabled its pointer events.
  - `Sidebar` (uncontrolled): at phone width (below the `md` breakpoint, 768px) it now starts collapsed instead of expanded. The check runs in an effect after mount, so server and hydration renders are unchanged, and it is skipped where `window.matchMedia` does not exist (jsdom). The narrow default is not written to localStorage and does not fire `onCollapsedChange`.

- 15e826f: Fix axe `aria-dialog-name` on the calendar popovers: the `CalendarEventChip` event popover dialog is now named by the event title (falling back to "Event" for a blank title, which also names the chip trigger), and the `WeekCalendarView` create popover dialog is named "New event".
- 1b9cae1: Wrapper components now set their own `displayName` (for example `Switch`, `DialogTitle`, `CommandItem`), because newer Radix primitives and cmdk no longer expose one; `Sheet*` parts now report `Sheet*` names and `ScrollBar` reports `ScrollBar`. `@radix-ui/react-toggle-group` is pinned to `~1.1.11` (was `^1.1.11`), so apps keep the current ARIA roles until #195 decides on the 1.2 roles (`radiogroup` and `toolbar`). The repo's own lockfile moves to the latest Radix, recharts and dev-tool minors; the published dependency ranges are otherwise unchanged.

## 0.36.1

### Patch Changes

- 5efcca8: `WeekCalendarView` / `CalendarEventChip`: accessible names now come from visible content, so axe 4.14's `label-content-name-mismatch` no longer fires (#167). Day-header button: name is still "Mon 4", but from its visible text (the `aria-label` is removed and the children are no longer `aria-hidden`). Chip trigger: `aria-label` removed; the name is the title, then the visible time / location / etc., then an sr-only ", <time range>" when the range is not shown visibly (e.g. "Team standup 9:00 , 9:00–9:30 AM"). Streak: reads "N-day streak" via sr-only text instead of an `aria-label` on the role-less span. Dev dependency `@axe-core/playwright` bumped to `^4.14` (axe-core 4.14.1).

## 0.36.0

### Minor Changes

- 502f2c9: Bug and debt sweep:

  - `StackedBarChart`: a missing value (`null`, `undefined`, or any non-finite non-number) is now "no data". It draws no segment and reads `—` in the tooltip and the screen-reader table. `0` still draws and reads as 0 (#137).
  - `DataTable` tree mode: every row's first cell starts with sr-only "Level N, " text, so depth is announced and not just drawn as indent (#134). Consumer tests that read that cell's `textContent` will see the prefix.
  - New tone-text tokens `--success-text`, `--warning-text`, `--destructive-text` and `--info-text` (preset: `text-<tone>-text`). In the light theme they're the -700 shades, which keep 4.5:1 on white and on the `/10` alert tints; in dark they equal the base tones. `StatTile`, `Alert` and `AgentNodeCard` use them for tone text, and a toned `Alert` now draws its description in `foreground` instead of `muted-foreground`, which fell under 4.5:1 on every light tint (#153). Tailwind v4 CSS-first consumers that map tokens with `@theme inline` need `--color-<tone>-text` lines.
  - `AgentNodeRing` dense: keyboard focus is now an outline, so a needs-you dot keeps its warning halo while focused. A selected dot's outline steps out on focus (#159).

## 0.35.0

### Minor Changes

- b98453b: Add a Badge `success` variant (`bg-success` with `text-success-foreground`), for passing checks and other positive states.

## 0.34.0

### Minor Changes

- 9a39c87: Add `AgentNodeRing`, a circular canvas node button: a context-gauge ring around a state disc with `name`, state label, and `charge` / `cost` detail line. Sizes `root`, `default` and a dense dot form; `selected` (`aria-pressed`), a needs-you outline, and `nudgeAt` / `hardStopAt` set the ring tone via `contextGaugeTone`.

## 0.33.0

### Minor Changes

- 0bbd15d: `Button`, `Toggle` and `ToggleGroup` gain `size="touch"` for touchscreens: 96px tall (and at least 96px wide), larger type and 32px icons. `Button` keeps its icon-beside-label row (stack it with `className="flex-col"`); `Toggle` stacks the icon over its label. A `ToggleGroup` passes its `size` down to its items, and `orientation="vertical"` stacks the items as an equal-width rail.

  The `link` variant of `Button` now meets AA contrast in the light theme (it uses `text-accent-subtle-foreground` there; dark is unchanged).

## 0.32.0

### Minor Changes

- 766bc11: `Badge` gains `asChild` (render the badge look on a span, valid inside a button). `AgentNodeCard` gains `lane`, `charge` and `cost` slots plus an `AgentNodeCharge` chip whose charge source is sr-only text (part of the card's accessible name), not title-only.

## 0.31.0

### Minor Changes

- 17c0a52: Add `DataTable` tree rows (`getSubRows`, `expanded` / `onExpandedChange` / `defaultExpanded`, `getRowLabel`, optional `getRowId` so expanded state survives live inserts, expand-all / collapse-all) and keyboard-operable column sorting (header `<button>` + `aria-sort`), the `StackedBarChart` component, and the `DayTimeline` component (per-day spans on a 24 h axis; `kinds` prop of `{ key, label, lane? }` sets the legend, lane and cycled `--chart-n` color), plus the `--chart-1..6` color tokens (light and dark, with `bg-chart-n` utilities in the Tailwind preset).
- 05580ac: Add `Sparkbars` (a ~20px inline bar strip for a table cell: heights scale to the row's own max, a zero is a muted stub, `--chart-1` fill) and `InlineStackedBar` (an 8px rounded bar split by share, each segment coloured by a caller-picked `--chart-1..6` token, optional label line). Both carry exact values in a hover `title` and a `role="img"` summary listing each value.
- 7be69a0: Add `StatTile` (a `dl` KPI tile: value, period-over-period `delta` with a `goodWhen` tone, `hint`, `unavailable` reason, muted zero) and `TrendChart` (recharts multi-series line chart in `StackedBarChart`'s API: missing values are gaps, not zero; optional muted `background` bars on their own axis; `role="img"` summary and sr-only table).

### Patch Changes

- 5c63630: Narrow the `@tanstack/react-table` peer range from `>=8` to `^8` (v9 dropped `useReactTable`, so the barrel import threw under Bun). Add `StatusDot` (working / needs-you / idle / done) and a Badge `warning` variant; `AgentNodeCard` now renders its dot through `StatusDot`.

## 0.30.0

### Minor Changes

- a68d4e4: Add `ContextGauge`, `AgentNodeCard`, the `Transcript` compound (user turn, text, note, thinking, tool call, todos, permission prompt) and `ResizablePanelGroup`/`ResizablePanel`/`ResizableHandle` (new dependency `react-resizable-panels`). Fix the published package missing `dist/tailwind/index.d.ts`: the build's clean step raced the tailwind entry's type output.

## 0.29.1

### Patch Changes

- 2d202fc: `WeekCalendarView` chip affordances now gate on their corresponding view-level `onEvent*` prop, matching the gating idiom already used for resize/edit-activity/duplicate:
  - The chip's Edit action (popover button + quick-edit icon) gates on `onEventEdit`.
  - The chip's Delete action (popover button + quick-delete icon) gates on `onEventDelete`.
  - The chip's complete-toggle (checkbox + "Mark complete"/"Mark incomplete" popover button) gates on `onEventToggleComplete`.
  - The chip's Lock/Unlock button gates on `onEventToggleLock`.
  - Shift+drag recurrence-select (which lands its release in the `onEventEdit` handler) now requires `onEventEdit` to engage at all — without it, a shift+drag on an event with `onEventMove` wired falls through to a plain (non-shift) move instead of silently doing nothing.

  A consumer that renders `WeekCalendarView` with zero (or a subset of) these handlers now gets a genuinely read-only calendar for the ungated affordances, instead of a chip that mutates local state with nowhere for the change to go. Consumers passing all four handlers see no behavior change.

  Shift+drag recurrence-select itself remains a deprecated-recurrence-era leftover (recurrence creation/editing UI was removed from the library in wave 3L) and is a removal candidate in a future wave.

## 0.29.0

### Minor Changes

- 093e0dc: CarsickYak theme preset: `themes/carsickyak.css` scoped semantic-token override (`.theme-carsickyak` light / `.theme-carsickyak.dark`), exported subpath. Ember primary + pine secondary on neutral grounds; new palette-extra vars (`--ember`, `--pine`, `--gold`, `--sage`, `--navy`, `--yak-brown`) and a `--font-serif` slot.

## 0.28.1

### Patch Changes

- b95650a: FormDialog renders `noValidate` on its internal form — the shell owns custom-controlled validation; native constraint validation no longer pre-empts in-form error rendering.

## 0.28.0

### Minor Changes

- 3fdbaae: Form shell wave (slot-W2): apps own form interiors.

  Added:
  - `FormDialog` — composed form-dialog shell: title/description header, scrollable form body (children), Cancel/Save footer wired via `formId`; `footer` render-prop receives the exported `FormDialogFooterContext` ctx (`formId`, `isPending`, `close`); `isPending`, `submitDisabled`, `submitLabel`, `pendingLabel`, `size` props.
  - `ColorSwatchPicker` — color swatch grid for `CalendarEventColor` with `aria-pressed` group semantics, `size` (`sm` / `md`); full palette exported as `EVENT_COLORS`. The calendar-event-chip inline edit form now reuses it.

  BREAKING (0.x — ships as minor): `EventFormDialog`, `EventFormDialogProps`, `EventFormValues`, `ActivityTemplateDialog`, `ActivityTemplateDialogProps`, `ActivityTemplateValues`, and `ActivityScheduleSlot` are removed from the public export surface. Migration: compose the form interior app-side on `FormDialog` — the field building blocks (`TaskTimeFields`, `TimeInput`, `NumberInput`, `buildIso`, `toTimeSlot`, `eventColorVariants`, `CalendarEventColor`) remain exported.

## 0.27.0

### Minor Changes

- 6e407b0: Slot generalization W1 — extension convention + cheap evidenced slots: ChatPanel `header`/`actions`/`modal`/aside passthrough, ChatFab `icon`/`label`/`position`, EmptyState + HeroCard `renderCta`, SleepToggle `label`, Sidebar controlled `collapsed`/`onCollapsedChange`, Combobox `renderOption`, DatePicker/DateRangePicker `renderTrigger` + Calendar `classNames`/`components` pass-through, CountUp `format`, TopBar/PageHeader/SidebarBrand `title` widened to ReactNode. All additive.

## 0.26.2

### Patch Changes

- f42d517: `SplitText`'s accessible-name mechanism switched from a prohibited `aria-label` on the wrapper span to an `sr-only` text child — fixes axe `aria-prohibited-attr` on every consumer (`aria-label` is not permitted on a role-less generic `<span>`).

## 0.26.1

### Patch Changes

- 28df4d6: The create-popover activity picker's "New activity…" `SelectItem` now renders only when `onCreateActivityRequest` is provided, instead of unconditionally whenever `createActivityOptions` was passed. `WeekCalendarView` also fixes its view-level wiring so a missing `onCreateActivityRequest` prop passes `undefined` through to `EventCreateForm` rather than an always-defined wrapper that made the leaf-level gate inert. Apps relying on the entry appearing with no handler behind it (none known) will see it hidden.

## 0.26.0

### Minor Changes

- e9470d2: `SidebarItem` gains an `asChild` prop (Radix Slot) — consumers can supply their own link element (e.g. `next/link`) for client-side navigation; item classes, `aria-current`, and internal icon/label markup merge into the child.

### Patch Changes

- 1778a3b: SSR-safe `usePrefersReducedMotion`/MagneticButton hover check via `useSyncExternalStore`; fixes `window is not defined` 500 when SSR-rendering SplitText/MagneticButton/ProgressLine/CountUp/BrandSplash.

## 0.25.0

### Minor Changes

- 6454045: WeekCalendarView: controlled create-popover reopen + duplicate-from-event
  - **`createRequest` / `onCreateRequestDismiss`** — new `WeekCalendarView` props for a controlled reopen of the create popover with an activity preselected. When `createRequest` transitions to a non-null value, the popover opens at the slot (day/time derived from the ISO bounds via local wall-clock getters), with `activityId` preselected in the picker (title/color seeded from the matching `createActivityOptions` entry, then `draft` overrides applied on top). Submit flows through the existing `onEventCreate` path; a dismiss without submit (Cancel / Escape / outside click) fires `onCreateRequestDismiss`. Absent/null leaves the uncontrolled drag-create behavior byte-for-byte unchanged. New exported types: `CreateRequest`, `EventCreateDraftSeed`.
  - **`onEventDuplicate`** — new `WeekCalendarView` prop that renders a **Duplicate** action in the event popover (only when provided; no `activityId` requirement). Firing it calls back with the source event and closes the popover, taking no other action.

## 0.24.0

### Minor Changes

- 9a2db90: RouteErrorFallback: optional `homeHref`/`homeLabel` props render a secondary home link below the retry button — for root/global boundaries that strand the user with no surviving nav

## 0.23.0

### Minor Changes

- f7a2e94: Wave 3L — Activity model: recurring creation/editing moves to app-side activity schedules, calendar events link to activities, and a new template + event-form dialog pair replaces the old type-morphing form.

  New / changed exports:
  - `CalendarEvent.activityId?: string | null` — links a calendar event to an activity.
  - `CalendarEventChipProps.onEditActivity?: (event: CalendarEvent) => void` — chip popover shows an "Edit activity" action only when `event.activityId` is non-null AND the handler is provided.
  - `WeekCalendarViewProps.onEventEditActivity?: (event: CalendarEvent) => void` — view-level threading for the chip's "Edit activity" bridge.
  - `WeekCalendarViewProps.createActivityOptions?: readonly CreateActivityOption[]` + `CreateActivityOption` (`id`, `label`, `color?`, `defaultDurationMin?`) — feeds an activity picker (`Select`) at the top of the drag-create popover. Selecting an option seeds title/color; `defaultDurationMin` shows an inline "Use N min" snap button.
  - `WeekCalendarViewProps.onCreateActivityRequest?: (slot: { start: string; end: string }) => void` — fires when the picker's "New activity…" sentinel is chosen; closes the popover.
  - `EventCreateSubmitPayload.activityId?: string | null` — carried on the create-popover submit payload (`null` for "No activity").
  - `ActivityTemplateDialog` (new component) + `ActivityScheduleSlot`, `ActivityTemplateValues`, `ActivityTemplateDialogProps` — standalone activity template editor: title, color, description, default location, min/max duration, weekly target sessions, and a weekday schedule builder (toggle a day to add a start-time + duration row).
  - `EventFormDialog` (new component) + `EventFormValues`, `EventFormDialogProps` — event editor dialog: title, all-day, `TaskTimeFields` (date/start/end), color, location, description.
  - `ActionConfirmCard.entityType` gains `'activity'` (now `'habit' | 'goal' | 'event' | 'activity'`).

  Deprecated but still functional (display fan-out unchanged when present, no behavior change when absent): `CalendarEvent.recurrenceDays`, `recurrenceFrequency`, `recurrenceCount`, `seriesDays`, `streak`.

  **BREAKING:**
  - `WeekCalendarViewProps.onEventCreate` signature changed — payload is now the explicit `EventCreateSubmitPayload` interface (title, start, end, allDay?, color?, location?, description?, activityId?) instead of `Omit<CalendarEvent, 'id'>`. Recurrence fields (`recurrenceFrequency`, `recurrenceCount`, `recurrenceDays`) are no longer part of the create payload.
  - `WeekCalendarViewProps.recurrenceEditMode` removed.
  - Recurrence controls (Repeat select, repeat-count `NumberInput`, Days toggle group) removed from the drag-create popover; recurrence section removed from the chip edit popover.
  - `ActivityFormDialog`, `ActivityFormDialogProps`, `ActivityFormValues`, `ActivityType`, `ActivitySocial` exports removed — replaced by `EventFormDialog` (event editing) and `ActivityTemplateDialog` (activity template editing).
  - `TaskTimeFieldsProps` loses its 9 recurrence props: `recurrence`, `onRecurrenceChange`, `recurrenceCount`, `onRecurrenceCountChange`, `recurrenceDays`, `onRecurrenceDaysChange`, `showRecurrence`, `repeatMin`, `repeatMax`.

  Single known consumer (cybond) — coordinate the app-side migration to `EventCreateSubmitPayload`/`EventFormDialog`/`ActivityTemplateDialog` before upgrading.

## 0.22.0

### Minor Changes

- df736ba: Add `RouteErrorFallback` — shared fallback UI for Next.js `error.tsx` boundaries. Composes `ErrorPage` + retry `Button`, renders optional `error.digest` reference line. Framework-agnostic (`reset` callback only; no `next/*`/`@sentry/*` imports).

## 0.21.0

### Minor Changes

- c8fd249: Repeat-count fields are blank by default: an untouched count on a recurring save now emits `recurrenceCount: undefined` (open-ended series) from both the drag-create popover and ActivityFormDialog. NumberInput gains an opt-in `allowEmpty` prop (`value`/`onChange` widen to `number | undefined` on that arm only). `WeekCalendarView` gains an opt-in `recurrenceEditMode` prop: `'server'` preserves a stored row's empty `recurrenceDays` on chip-popover edits instead of transiently fanning the edited chip out across selected weekdays (for consumers whose rows are server-materialized); default `'local'` keeps the pre-wave behavior of adopting the emitted days unconditionally. The drag-create popover now pre-selects the creation day in the days row (an untouched single-day create still emits `recurrenceDays: undefined` — only an explicit extra day or a repeat frequency produces a series). The chip-edit popover's days row now pre-selects a day-less event's own day (an untouched edit save still round-trips `recurrenceDays: undefined`; events with stored days are unaffected). Both calendar popovers (drag-create and chip edit) now cap to the viewport (`max-h` + scroll, `collisionPadding`) instead of overflowing when taller than the available space. Deselecting a weekday from an event's days row now removes the event's chip from that day — an event with an active days selection renders only on the selected days (its start date remains the series time anchor; deselecting every day reverts it to a plain single-day event). Selecting Daily in either calendar popover's Repeat select now presses all seven days in the days row, and manually toggling a day while Daily is selected switches the frequency to Weekly — Daily always means every day.

  BREAKING: `TaskTimeFieldsProps.recurrenceCount` is now `number | undefined` and `onRecurrenceCountChange` receives `number | undefined`.

## 0.20.0

### Minor Changes

- 9655770: `WeekCalendarView` gains `onWeekChange` and `resyncToken` — both optional, backward compatible.
  - `onWeekChange?: (weekStart: string) => void` — fires on week navigation only (not on mount), payload is the new week's Sunday as a local-ISO date string.
  - `resyncToken?: string | number` — on identity change, re-seeds internal `localEvents` state from the `events` prop; deferred while a drag is active; never touches the currently displayed week.

## 0.19.0

### Minor Changes

- 0b134f5: `CalendarEventChip`'s top-right adornment cluster is reworked into an absolutely-positioned sibling of the trigger button (never nested — an interactive control must never sit inside another interactive control): quick edit (pencil) and quick delete (x) reveal on hover/focus-within via `motion-safe:` opacity, the complete-toggle checkbox renders when `completable` + `onToggleComplete` are both set, and a new lock toggle renders whenever `onToggleLock` is wired (filled `Lock` when `locked`, `LockOpen` at reduced opacity when unlocked). The chip title is now flush left (the old fixed left indent is gone) with dynamic right padding that reserves space for whichever icons are idle-visible.

  `CalendarEvent` gains `locked?: boolean` and `CalendarEventChipProps`/`WeekCalendarView` gain `onToggleLock`. A locked event blocks `onMoveStart`/`onResizeStart` and hides the resize strips — the popover, quick edit/delete, and complete-toggle all keep working regardless of lock state.

  **Breaking, semantics-correcting:** all chip/popover time display, `buildIso`, and `toTimeSlot` now use LOCAL wall-clock semantics instead of the previous UTC-parts reading. `buildIso`/`toTimeSlot` (from `lib/time`) build/read the typed `HH:MM` against the LOCAL calendar day, not the ISO string's own written (UTC or offset) digits — consumers who relied on the old UTC-digit behavior will see different clock values for events whose stored instant carries a non-UTC offset. `WeekCalendarView`'s day-membership (recurrence fan-out, overnight-event splitting) now derives from parsed `Date` objects' local getters (`getFullYear`/`getMonth`/`getDate`), never from slicing the ISO string's own date substring — an event that only crosses midnight in UTC but not in the viewer's local timezone now correctly renders as a single chip instead of incorrectly splitting across days.

## 0.18.0

### Minor Changes

- 99b2792: Recurrence UI across the calendar and activity components: `WeekCalendarView`'s drag-to-create popover (`EventCreateForm`) gains a repeat-count `NumberInput` that appears once a non-None `Repeat` frequency is chosen, emitted as `recurrenceCount` on the create payload. `ActivityFormDialog`/`TaskTimeFields` gain a weekday toggle-group picker (`recurrenceDays`) that renders when recurrence is set to Weekly. `CalendarEvent` gains `seriesDays`, letting `CalendarEventChip`'s edit popover seed its Days picker from a wider recurring series (taking precedence over `recurrenceDays`) without `WeekCalendarView` fanning that chip's display across those days — saving still writes the picked days back under `recurrenceDays`.

## 0.17.0

### Minor Changes

- 5242d14: WeekCalendarView: `use24h` prop switches the gutter labels, current-time label, event chip times, and the drag-create popover to 24-hour format; new `dayWindows` prop (7 entries, Sun-first, fractional hours supported) drives per-day wake/sleep windows — windowed mode spans the union window with per-day off-hour shading, full-day mode shades per-day wrap zones, and drag-create is blocked outside each day's window. The current-time indicator is now client-only (fixes an SSR hydration mismatch on minute ticks) and renders as an opaque chip that no longer overlaps hour labels. `CalendarEventChip` gains the same `use24h` prop. `DayWindow` type exported. Playwright config honors `SB_PORT` for worktree e2e runs.

  ActivityFormDialog: rich-field parity (color, location, description, all-day), solo/group radio social section with visibility-gated joinability, compact viewport-fitting layout (pinned header/footer, scrollable body, 85vh cap). BREAKING for the exported types: `ActivityType` union drops `'habit'` (now `'task' | 'goal'`) and `ActivityFormValues` gains the rich fields — pre-1.0 minor per repo convention.

  WeekCalendarView: drag-create/move now only engages after the pointer crosses a slop threshold, so a stationary press (click) no longer misfires as a drag.

  CalendarEvent gains an optional `completed` field; `CalendarEventChip` gains an `onToggleComplete` prop that renders a "Mark complete" / "Mark incomplete" popover action and strikes through the title when completed. `WeekCalendarView` gains a matching `onEventToggleComplete` prop — toggling a recurrence instance toggles the original event. `SleepBand`'s `interactive` prop is removed: off-hour shading is now always `pointer-events-none`, so event chips inside sleep zones stay clickable while drag-create is still blocked by the existing slot-level window guard.

  CalendarEvent gains `streak` and `completable`: completable events render a one-click complete circle on the chip itself (sibling checkbox button — no nested-interactive), and streaks show as an inline flame+count on the chip's time line.

## 0.16.0

### Minor Changes

- 7a06685: Cohesion + signatures: `resolved`/`onResolveComplete` resolve gesture on `BorderTrace`/`TraceBorder` (the anti-spinner closes the loop), brand-eased `Skeleton` shimmer on a scale-derived period, new `SplitText` staggered char reveal, new `MagneticButton` hero CTA, `STAGGER.charMs` + `SHIMMER_PERIOD_MS` tokens, TraceBorder reduced-motion still-ring fix.

## 0.15.0

### Minor Changes

- 0a5a70b: Splash → app handoff: `startBrandHandoff` view-transition helper, `handoffName`/`exit` on `BrandSplash`, `handoffName` on `SidebarBrand`, tokenized view-transition CSS defaults. Browsers without the View Transitions API (and reduced-motion users) get the existing exit fade.

## 0.14.0

### Minor Changes

- 693e12c: Elevate the loading components onto the brand motion tokens: eased trace loop, appearance threshold (`appearDelayMs`, no sub-150ms flash), static full-ring reduced-motion state, and a deliberate `BrandSplash` entrance.

## 0.13.1

### Patch Changes

- 30170b4: Fix `Sidebar` crashing during SSR. The collapsed-state `useState` initializer
  read `localStorage` in the render phase, throwing `localStorage is not defined`
  when rendered on the server (and `SecurityError` in some privacy modes). The
  read is now wrapped in a `try/catch` that defaults to expanded, making
  `Sidebar` SSR-safe.

## 0.13.0

### Minor Changes

- 38e017b: Add `BorderTrace` + `TraceBorder` pending indicators and `BrandSplash` intro component. Deprecate `Spinner`.

## 0.12.1

### Patch Changes

- 0134c68: `TaskTimeFields` now accepts optional `repeatMin` (default `1`) and `repeatMax` (default unbounded) props, forwarded to the repeat-count input so consumers can constrain the recurrence count to their own range.

## 0.12.0

### Minor Changes

- 170cd90: Add the Activities Unification component set:
  - `StreakBadge` — inline streak indicator pill (icon + count), sized off `Badge`.
  - `TaskTimeFields` — shared scheduling field group (date, start/end time, recurrence, repeat count). Uses the scroll-spinner `TimeInput` for start/end and exposes a `use24h` prop to display times as 24-hour (`HH:MM`) instead of a 12-hour AM/PM toggle.
  - `ActivityCard` — presentational card for tasks, goals, and habits with balanced compact spacing.
  - `ActivityFormDialog` — type-morphing create/edit dialog for activities; forwards `use24h` to its time fields.

  Also:
  - `TimeInput` gains a `size` prop (`'sm' | 'md'`) so it can match form-field height; default stays `'sm'`.
  - New `lib/time` helpers (`buildIso`, `toTimeSlot`) for UTC time/slot conversion.

## 0.11.0

### Minor Changes

- f2f4f3a: Add core motion primitives: `ScrollReveal` (scroll choreography Layer 1), `StaggerReveal` (arrival Pattern 5), `ProgressLine` (cinematic progress, Pattern 2), `useReducedMotionSafe`, and pure motion variant builders. `Skeleton` gains a `variant` prop — shimmer is the new default, `pulse` remains as an escape hatch. Tailwind preset animation easings now use brand curves, and a `shimmer` keyframe is added. `framer-motion` (>=12) is now a peer dependency.

## 0.10.0

### Minor Changes

- 79b5c3e: Add TokenChip (balance display with normal/low/zero states) and TokenCost (inline AI cost estimate chip) for token-gated AI UIs.

## 0.9.0

### Minor Changes

- 42747f7: Add motion design tokens: CSS vars (`--motion-*`, `--ease-*`), MOTION/EASE/EASE_CSS/STAGGER/SPRING_MAGNETIC constants, and Tailwind preset duration/easing mappings.

## 0.8.0

### Minor Changes

- cd3f499: Add collapsible Sidebar and SidebarItem components with localStorage-persisted collapse state. Export AppShell, ChatPanel, EmptyState, HeroCard, PageHeader, and ChatFab from the library index.

## 0.7.0

### Minor Changes

- e1fe659: feat(calendar): drag rewrite — multi-day create, cross-day move, shift+duplicate, two-handle resize, time labels, escape cancel, sleep block, grab cursors, full create form, Today button position fix

## 0.6.0

### Minor Changes

- afb7dde: Add 15 wave 6 shell and gamification components: AppShell, Sidebar, SidebarItem, TopBar, ChatPanel, ChatFab, HeroCard, StatChip, PageHeader, FilterChip, EmptyState, XpBar, PointBadge, LeaderboardTable, ScoreHistory
- e3c320d: Add CalendarEventChip with Radix Popover (title, time range, description, edit/delete actions, custom renderPopover slot) and CalendarNavBar with week-navigation arrows and day/month/year dropdowns. WeekCalendarView now manages week state internally (defaultWeekStart replaces required weekStart) and renders both new components.

## 0.5.0

### Minor Changes

- 22fcbdf: Wave 5 — Transfers

  New components:
  - `CountUp` — animated number counter, viewport-triggered, respects prefers-reduced-motion
  - `BentoGrid` / `BentoCell` — responsive bento-style grid layout primitives with span variants
  - `Timeline` / `TimelineItem` — vertical timeline with dot connectors and generic slot API
  - `WeekCalendarView` — 7-day week calendar grid with hour-slot event positioning, configurable hour range

- c2d2a61: Wave 5 — Standard gap components

  New components:
  - `Kbd` — styled keyboard key display; single key via children, key combos via keys prop
  - `HoverCard` / `HoverCardTrigger` / `HoverCardContent` — Radix hover-triggered detail card with 300ms open delay
  - `NumberInput` — controlled number input with decrement/increment buttons, min/max/step, forwarded ref

## 0.4.0

### Minor Changes

- b075297: Wave 4 — DataTable, PaginationControl, ErrorBoundary

  **New components:**
  - `PaginationControl` — accessible pagination with first/prev/next/last navigation, page count summary, and keyboard support
  - `DataTable` — TanStack Table v8 wrapper with column sorting, optional pagination (fixed or configurable page size with a rows-per-page selector), and an empty state
  - `ErrorBoundary` — class component that catches render errors and renders a fallback; supports custom fallback nodes or render functions
  - `ErrorPage` — presentational 404/500 error page with optional custom title, description, and action slot

  **Improvements:**
  - `DatePicker` / `Calendar` — fixed nav button z-index so previous-month arrow is clickable; corrected `space-y-3` → `flex-col gap-3` on month container to prevent margin bleed onto absolutely-positioned buttons; fixed dropdown chevron alignment (`inline-flex items-center` on `caption_label`)
  - Foundation/Colors story — expanded to cover full token set (accent scale, item-hover, feedback colors) with paired fill/foreground chip layout

- a04295f: Add `--item-hover` semantic token for list/menu item hover backgrounds. Fix Dialog entry animation (fade+zoom, no directional slide). Add `CollapsibleIndicator` with rotating chevron. Fix `TooltipProvider` delay from 700ms to 300ms. Apply `--item-hover` to Select, DropdownMenu, ContextMenu, Command item hovers. Brand audit: token usage, radii, focus rings, typography. Reorganise Storybook into semantic subcategories. Fix Combobox story to track selected value.

## 0.3.0

### Minor Changes

- bcade2f: Add wave-3a components: AlertDialog, Sheet, DropdownMenu, ContextMenu, Tabs, Accordion, Collapsible
- 30dda4d: Add wave-3b components: NavigationMenu, ScrollArea, AspectRatio, Table, Breadcrumb, Pagination, Slider
- 78dda5a: Add wave-3c components: FormField, Toggle, ToggleGroup, Command, Combobox, Toast, DatePicker

## 0.2.0

### Minor Changes

- 6b5c87c: Add Wave 2 components: Dialog, Tooltip, Popover, Alert, Progress, Checkbox, RadioGroup, Switch, Select

## 0.2.0

### Minor Changes

- 87d4016: Wave 1: foundation component library

  First release of `@cy/ui`. Includes 10 production-ready components built on Radix UI primitives with Tailwind CSS and CVA:
  - **Avatar** — with AvatarImage and AvatarFallback, sm/md/lg sizes
  - **Badge** — 4 variants: default, secondary, destructive, outline
  - **Button** — 6 variants × 4 sizes, asChild support via Radix Slot
  - **Card** — Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter
  - **Input** — fully accessible, forwarded ref
  - **Label** — wraps @radix-ui/react-label
  - **Separator** — horizontal and vertical orientations
  - **Skeleton** — animate-pulse loading placeholder
  - **Spinner** — sm/md/lg sizes, role="status" with aria-label
  - **Textarea** — forwarded ref, resizable

  All components: 100% test coverage, axe-clean, dark-mode-first, Storybook stories included.
