import * as React from 'react'
import { customColorStyle } from '@/lib/color'
import { coversLocalDay, localDayStart } from '@/lib/day-span'
import { HOURS_PER_DAY, MINUTES_PER_HOUR, MS_PER_DAY, MS_PER_MINUTE } from '@/lib/minutes'
import { useIsomorphicLayoutEffect } from '@/lib/use-isomorphic-layout-effect'
import { cn } from '@/lib/utils'
import { FOCUS_BANDS, FOCUS_OUTLINE } from '@/lib/focus'
import { onScreen, useReturnFocus } from '../calendar-event-chip/return-focus'
import {
  layoutDayColumn,
  STRIP_FLOOR_PX,
  SUMMARY_FLOOR_PX,
  summarizesContinuations,
} from './day-column-layout'
import { ContinuationSummary } from './continuation-summary'
import { SHORT_DAY_NAMES } from '@/lib/day-names'
import { selectedEdgeCls } from './selected-edge'
import {
  drawnSpan,
  MIN_VISUAL_MINUTES,
  minutesOfDay,
  wallClockSpan,
  type MinuteWindow,
  type WallClockSpan,
} from './overlap'
import {
  CalendarEventChip,
  eventColorVariants,
  useEventSelection,
  type CalendarEvent,
  type EventSelectionContext,
  type ConfirmLockedChange,
  type LockedChangeContext,
} from '@/components/ui/calendar-event-chip'
import { EMOJI_FIRST } from '@/components/ui/calendar-event-chip/calendar-event-chip'
import {
  armClickGuard,
  CLICK_GUARD_EXPIRY_MS,
} from '@/components/ui/calendar-event-chip/click-guard'
import {
  ChipContinuesAllDayContext,
  type ChipContinuation,
} from '@/components/ui/calendar-event-chip/continues-all-day'
import { ChipDrawnHeightContext } from '@/components/ui/calendar-event-chip/drawn-height'
import { ChipDrawnMinutesContext } from '@/components/ui/calendar-event-chip/drawn-minutes'
import {
  EMOJI_TITLE_CLAIM_EM,
  TITLE_CLAIM_EM,
} from '@/components/ui/calendar-event-chip/title-claim'
import {
  escapeInScope,
  gateLockedChange,
  patchEvent,
} from '@/components/ui/calendar-event-chip/selection'
import { CalendarNavBar, type CalendarNavSource } from '@/components/ui/calendar-nav-bar'
import { useDragState, type DragMode } from './drag'
import { GhostEvent } from './ghost-event'
import { SleepBand, type DayWindow } from './sleep-band'
import { asleepSides, hiddenOutsideWindow, SleepZoneRow } from './sleep-zone-marker'
import type { ListedChipProps } from './chip-list-popover'
import { shiftWallClock } from '@/lib/wall-clock'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  EventCreateForm,
  fanOutCreate,
  type EventCreateMoreOptionsPayload,
  type EventCreateSubmitPayload,
  type CreateActivityOption,
  type EventCreateDraftSeed,
} from './event-create-form'

export type {
  EventCreateSubmitPayload,
  CreateActivityOption,
  EventCreateDraftSeed,
} from './event-create-form'

/**
 * Controlled request to (re)open the create popover at a slot with an activity
 * preselected — the mechanism behind the app's "new activity → reopen" and
 * "duplicate event" flows. When this transitions to a non-null value, the view
 * opens the create popover at the slot with `activityId` preselected in the
 * picker (title/color seeded from the matching `createActivityOptions` entry,
 * then `draft` overrides applied on top). Submit flows through the existing
 * `onEventCreate` path; a dismiss without submit fires `onCreateRequestDismiss`.
 */
export interface CreateRequest {
  /**
   * Slot bounds, parsed with `new Date(...)` — pass any parseable form. Same shape
   * `onCreateActivityRequest` emits (offset-less local wall-clock text).
   */
  readonly slot: { readonly start: string; readonly end: string }
  /** Preselects this activity in the create form's picker. */
  readonly activityId?: string | null
  /** Optional field seeding; each present key wins over the activity-option seed. */
  readonly draft?: EventCreateDraftSeed
}

export type {
  CalendarEvent,
  CalendarEventColor,
  DayOfWeek,
  LockedChangeContext,
  RecurrenceFrequency,
} from '@/components/ui/calendar-event-chip'

/**
 * Days a `WeekCalendarView` shows side by side: 7 is a week (Sunday-first unless `weekAlign` is
 * `'date'`), 1 a single day.
 */
export type WeekCalendarDayCount = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface WeekCalendarViewProps {
  /**
   * Initial anchor date (`YYYY-MM-DD`, local). At `dayCount` 7 the range starts on that date's
   * Sunday (on the date itself with `weekAlign="date"`); below 7 it starts on the date itself.
   */
  readonly defaultWeekStart?: string
  /**
   * Days shown side by side, 1..7 (default 7). At 7 the range is the anchor's Sunday-first week
   * (see `weekAlign`); below 7 it starts on the anchor day, and the nav bar steps by `dayCount`
   * days. The region is named "Week calendar" at 7, "Day calendar" at 1 and "N-day calendar"
   * otherwise. Per-weekday inputs (`dayWindows`) always follow each column's real weekday.
   */
  readonly dayCount?: WeekCalendarDayCount
  /**
   * Where a 7-day range starts (default `'sunday'`). `'sunday'` snaps it to the anchor's
   * Sunday-first week. `'date'` starts it on the anchor date itself, exactly as below 7: the
   * columns run from the anchor's weekday (a Saturday anchor shows Sat..Fri), the nav bar steps
   * 7 days and its Today is disabled only on today's own date, and swipe stays off. `dayWindows`,
   * the today marker and recurrence days follow each column's real weekday either way.
   * `onWeekChange` still emits the Sunday of the first displayed day. No effect below 7 days.
   */
  readonly weekAlign?: 'sunday' | 'date'
  /**
   * A local day (`YYYY-MM-DD`, compared with each column's local calendar day) whose column is
   * drawn about twice as wide as the others, which shrink equally (e.g. today). Applies at
   * `dayCount` 7 and 3 only; at any other `dayCount`, or when no column shows that day, it has
   * no effect and the columns stay equal. No column (the widened one included) goes below 40px:
   * where the grid is too narrow for 2x, the other columns hold at 40px and the widened one takes
   * what is left; a grid too narrow for every column at 40px scrolls sideways. The day headers,
   * all-day row and hour grid share the widths. A clicked day header's own expansion wins while
   * it is open, and clears when `expandedDate`, `dayCount` or `weekAlign` change, or `date` moves the
   * visible range.
   */
  readonly expandedDate?: string
  /**
   * Controlled anchor date (local day). When set, the range always follows it (later changes
   * included) and navigation only reports through `onDateChange`; `defaultWeekStart` is ignored.
   * A Day/Month/Year select widens its column only once `date` echoes it: `date` arriving as the
   * selected local day, or as the first day of the range that holds it (in a Sunday-first 7-day
   * week, its Sunday: the `onWeekChange` value), widens. Any other date, including a UTC-midnight
   * round trip in a negative-offset zone, does not, and neither does a select that leaves `date`
   * unchanged.
   */
  readonly date?: Date
  /**
   * Fires on every navigation request — nav bar prev / next / today / select, or a swipe
   * (`'prev'` / `'next'`) — with the requested anchor date. Uncontrolled views also move.
   */
  readonly onDateChange?: (date: Date, source: CalendarNavSource) => void
  /**
   * Fires when the header-expanded day changes, with that column's local day (a `Date` at local
   * midnight, like `date`) or `null` once none is expanded. Sources: a day-header click or clear,
   * a nav select (once the column widens: in a controlled view, when `date` echoes it), and every
   * reset of the expansion (prev / next / today / swipe, and `expandedDate`, `dayCount`,
   * `weekAlign` or `date` moving the range). It never fires on the initial render or when the
   * value did not change, and a parent-driven `expandedDate` alone does not fire it (that widening
   * is not a header expansion). Fires from an effect, after the render that shows the change.
   */
  readonly onExpandedDayChange?: (date: Date | null) => void
  /** Hides the built-in nav bar (an app driving `date` from its own header). */
  readonly hideNav?: boolean
  /**
   * Touch swipe between ranges (default `true`; active only when `dayCount` < 7). A horizontal
   * touch swipe that starts on the day headers or an empty grid cell and is released at least
   * 48px from its start, with |dx| > 1.5 × |dy|, steps `dayCount` days (left = next, right =
   * previous) and fires `onDateChange` with `'next'` / `'prev'`.
   *
   * While active, cells, the header row and the chip layer are `touch-action: pan-y`, so a phone
   * still scrolls the hour grid vertically, and a swipe may start on an event.
   *
   * Unless this is `false`, a touch drag-create needs a 250ms hold first (every `dayCount`). A
   * touch drag-move or resize of an event always needs it, and shows the drag ghost once held:
   * moving more than 10px before the hold, or lifting early, cancels it, so the gesture scrolls
   * or swipes. Once the hold arms, a non-passive
   * `touchmove` listener calls `preventDefault` so the drag keeps drawing or moving, and that
   * gesture is never judged as a swipe. A tap creates on the 7-day week only. Mouse and pen
   * presses still create, move and resize immediately. A chip with under 24px between its resize
   * strips moves, not resizes, under a finger. A second finger landing anywhere on the calendar
   * cancels a touch create, move or resize: nothing is saved, and no finger swipes until all are
   * up. So does a change of the days shown mid-gesture, for a mouse or pen too.
   *
   * `false` turns swipe off; with `onEventCreate` set the cells then become
   * `touch-action: none`, so a touch drag creates immediately (at the cost of grid scrolling
   * starting on a cell). Moving an event still takes the hold. The default 7-day week sets no
   * `touch-action` on its cells.
   */
  readonly swipeNavigation?: boolean
  /**
   * Controlled selected event ids. Multi-select is opt-in: it turns on when any of
   * `selectedEventIds`, `defaultSelectedEventIds`, `onSelectedEventIdsChange` or
   * `selectionToolbar` is provided. Chips then toggle on Ctrl/Cmd+click, Ctrl/Cmd+Enter or Ctrl/Cmd+Space
   * and a 500ms touch long-press (on release where the event can be moved or resized), and on every touch tap on a timed event while a selection exists
   * (not with fixed ids and no `onSelectedEventIdsChange`: a tap then opens the event as before); a recurrence or
   * overnight-overflow instance selects its base event id. Escape, a tap or click on an empty grid cell, and a drag-create clear the selection
   * (when the gesture ends; a touch scroll or swipe keeps it).
   *
   * Dragging a selected event while two or more are selected moves every selected event by the
   * same local-day and wall-clock-minute delta, one `onEventMove` each. Locked ones stay put unless
   * `confirmLockedChange` approves.
   */
  readonly selectedEventIds?: readonly string[]
  /** Initial selected ids when uncontrolled. */
  readonly defaultSelectedEventIds?: readonly string[]
  /** Fires with the next id list whenever the selection changes. */
  readonly onSelectedEventIdsChange?: (ids: readonly string[]) => void
  /**
   * Rendered in a `role="toolbar"` named "Selected events" above the day headers while any id is
   * selected. Its ctx actions fan out one `onEventMove` / `onEventDelete` / `onEventEdit` per
   * selected event and update the view's local events; `moveByDays` shifts by local calendar
   * days and emits real `toISOString()` instants. Locked selected events are skipped unless
   * `confirmLockedChange` approves.
   */
  readonly selectionToolbar?: (ctx: EventSelectionContext) => React.ReactNode
  /**
   * Opt-in confirmation that lets a person change locked events. Called with the locked events a
   * user action would touch: a drag-move or group drag and `moveByDays` (`'move'`), a resize, a
   * shift+drag recurrence-select, a chip popover edit and `editSelected` (`'edit'`; a patch that
   * only flips `locked` counts), a chip delete and `deleteSelected` (`'delete'`). `true` (or a
   * promise resolving `true`) applies the action to every event, locked ones included; `false`
   * applies it to the unlocked ones only, so a single locked event is left as it was. An async
   * answer is awaited with no optimistic change; an action without locked events never asks.
   * A throw or a rejected promise counts as `false`, and the error is rethrown asynchronously
   * (so it reaches `window` error reporting); return `false` to decline without an error.
   *
   * With it, a locked chip can be dragged and resized (each gated). Absent: locked chips cannot
   * be dragged or resized, selection actions and group drags skip them, and a chip's own popover
   * edit / delete runs ungated; the lock toggle is never gated.
   */
  readonly confirmLockedChange?: ConfirmLockedChange
  readonly events: readonly CalendarEvent[]
  /**
   * First hour of the grid's minimum window (default 8). The window grows to fit every timed
   * event on the shown days: down to the earliest event's start hour, so no event is pinned to
   * the top (unless `fixedWindow`). Capped at 23 so the window never passes midnight. Ignored
   * while `sleepEnabled` (the whole day shows) or `dayWindows` is set (their union is the minimum).
   * Applies to read-only views too (no mutation handlers), at any `dayCount`.
   */
  readonly hourStart?: number
  /**
   * Hours in the grid's minimum window (default 14). The window grows to fit every timed event on
   * the shown days: up to the latest event's end hour (24 for one running past midnight), so no
   * event is drawn off the grid (unless `fixedWindow`). All-day events never grow it, nor does a
   * multi-day event's middle day, which is drawn cut to the window (#424). Capped at 24 minus the
   * capped `hourStart`: the window never passes midnight.
   */
  readonly hourCount?: number
  /**
   * Holds the grid to exactly its window: `hourStart`..`hourStart + hourCount`, or the
   * `dayWindows` union when set (#338). Timed events never grow it; an event crossing an edge is
   * drawn clipped to the window, square and without a resize strip on the cut edge, and stays
   * clickable and draggable; one wholly outside is not drawn on the grid. Overlap is laid out on
   * the clipped spans. A day with events wholly outside gets a marker at the edge they fall past
   * (#371), "N while asleep" where that side is sleep (beyond the `dayWindows` union, or reached
   * by the `sleepStart` / `sleepEnd` band), else "N outside hours"; it lists them as chips with
   * their popover actions. No effect while `sleepEnabled` (the window is the whole day). Default
   * `false`: the window grows to fit every timed event.
   */
  readonly fixedWindow?: boolean
  readonly hourHeight?: number
  readonly use24h?: boolean
  /**
   * Fires when a chip is clicked. `event` is the piece the view drew, exactly as before: for a
   * continuation on a later day its id is `<id>:overflow:<date>` with that day's clipped
   * `start` / `end`, for a series instance `<id>:recur:<date>`. `info` (#383) names what the piece
   * is: the stored event and the whole occurrence it belongs to, with their real ids and times.
   * A callback that takes one argument keeps working. All-day chips call it too (#646): with it
   * they are buttons (Enter / Space, focus ring), without it inert labels.
   */
  readonly onEventClick?: (event: CalendarEvent, info: CalendarEventClickInfo) => void
  /**
   * Fires with the edited event. A popover save emits `start` / `end` as `toISOString()`
   * instants (`...Z`); a recurrence-select drag and a selection-toolbar edit emit the input strings
   * unchanged.
   */
  readonly onEventEdit?: (event: CalendarEvent) => void
  /**
   * Fires with the event to delete; the chip is gone already. After a keyboard delete the view
   * moves focus to a neighbouring chip, but it cannot see your own dialog close. If you ask first
   * (here, from `renderEventPopover` or in `confirmLockedChange`), place focus yourself as the
   * dialog closes, when it is left on the page body: a Radix dialog opened without its `Trigger`
   * always leaves it there. For example, `onCloseAutoFocus={(e) => { e.preventDefault(); if
   * (document.activeElement === document.body) calendarWrapper.focus() }}`.
   */
  readonly onEventDelete?: (event: CalendarEvent) => void
  readonly onEventToggleComplete?: (event: CalendarEvent) => void
  readonly onEventToggleLock?: (event: CalendarEvent) => void
  /**
   * Threads to each chip's `lockLabel`: the lock button's accessible name while an event is
   * unlocked. Default `"Lock event"`.
   */
  readonly lockLabel?: string
  /**
   * Threads to each chip's `unlockLabel`: the lock button's accessible name while an event is
   * locked. Default `"Unlock event"`.
   */
  readonly unlockLabel?: string
  /**
   * Threads to each chip's `lockedLabel`: the word a locked event's accessible name carries, all-day
   * events included.
   * Default `"locked"`.
   */
  readonly lockedLabel?: string
  /**
   * Threads to the chip's `onEditActivity` — fires the popover's "Edit activity" action. The
   * action only renders on a chip whose event carries a non-null `activityId` when this is
   * provided.
   */
  readonly onEventEditActivity?: (event: CalendarEvent) => void
  /**
   * Threads to the chip's `onDuplicate` — renders the event popover's "Duplicate"
   * action whenever provided (no `activityId` requirement). Fires with the source
   * event and takes no other action; the app decides what to do (e.g. reopen the
   * create popover seeded from the event via `createRequest`).
   */
  readonly onEventDuplicate?: (event: CalendarEvent) => void
  /**
   * Fires on create-form submit. `start` / `end` are offset-less LOCAL wall-clock text
   * (`YYYY-MM-DDTHH:MM:SS`, e.g. `2026-03-07T09:30:00`; an all-day event runs local midnight to
   * the exclusive next local midnight), not `toISOString()` instants. `new Date(text)` parses it
   * as the browser-local time it was typed in; a server must be told the viewer's zone first.
   *
   * Also adds a keyboard "New event" control to each day column, shown on focus: one tab stop,
   * Left/Right change day, Enter/Space open the popover for one hour from now (today, rounded up)
   * or 9:00, kept within the visible hours.
   */
  readonly onEventCreate?: (event: EventCreateSubmitPayload) => void
  /**
   * Hovering the right edge of an event chip with a mouse or pen shrinks it to 70% of its
   * column slot, so the freed area takes a normal drag-create (needs `onEventCreate`). Touch is
   * unchanged. The chip restores when the pointer leaves its full-width box or the grid, when a
   * move, resize or recurrence-select press on it starts, and when any press is released; it
   * stays shrunk through a create drag. Only the chip the pointer shrank animates its width.
   * Default `false`: no edge strip is rendered and chips are untouched.
   */
  readonly hoverShrinkCreate?: boolean
  /**
   * Controlled reopen of the create popover with an activity preselected. A
   * transition to a non-null value opens the popover at `slot` (day/time derived
   * from the ISO bounds via local getters); `null`/absent leaves the uncontrolled
   * drag-create behavior byte-for-byte unchanged. A non-null→null transition is
   * inert — it never auto-closes an already-open popover (the popover closes via
   * its own submit/dismiss, which fires `onCreateRequestDismiss`).
   */
  readonly createRequest?: CreateRequest | null
  /**
   * Fires when a `createRequest`-opened popover closes without submit (Cancel,
   * Escape, outside click) so the app can clear its `createRequest` state. Never
   * fires for the uncontrolled drag-create popover or on submit.
   */
  readonly onCreateRequestDismiss?: () => void
  /**
   * When provided, the drag-create popover renders an activity picker fed
   * by these options ("No activity" · one per option · "New activity…",
   * with "New activity…" gated on `onCreateActivityRequest` also being
   * provided).
   */
  readonly createActivityOptions?: readonly CreateActivityOption[]
  /**
   * Fires when "New activity…" is selected in the create popover's activity
   * picker, with the drawn slot's bounds as offset-less LOCAL wall-clock text
   * (`YYYY-MM-DDTHH:MM:SS`). The create popover closes.
   */
  readonly onCreateActivityRequest?: (slot: {
    readonly start: string
    readonly end: string
  }) => void
  /**
   * Adds a "More options" button to the create popover. Pressing it closes the popover, creates
   * nothing, and passes on the slot and everything typed so far, so the app can open its own form
   * filled in. `start` / `end` are offset-less LOCAL wall-clock text, as in `onEventCreate`.
   * Focus does not return to the grid: the app's form takes it, at once or after loading. After a
   * `createRequest` open, `onCreateRequestDismiss` does not fire; clear `createRequest` here.
   */
  readonly onCreateMoreOptions?: (draft: EventCreateMoreOptionsPayload) => void
  /** Text of the `onCreateMoreOptions` button. Default "More options". */
  readonly createMoreOptionsLabel?: string
  /**
   * Fires with the moved event. Every move (a lone drag-move, a group move of several selected
   * events, and the selection toolbar's move) emits `start` / `end` as `toISOString()` instants
   * (`...Z`). Compare times with `new Date(x).getTime()`, never as strings.
   */
  readonly onEventMove?: (event: CalendarEvent) => void
  /**
   * Fires with the resized event. The edge that moved is a `toISOString()` instant (`...Z`,
   * #399; compare with `new Date(x).getTime()`); the other edge is the event's input string,
   * unchanged. A resize that ends where it began fires nothing.
   */
  readonly onEventResize?: (event: CalendarEvent) => void
  readonly onEventRestore?: (event: CalendarEvent) => void
  /**
   * Fires when navigation changes the displayed week — payload is the new
   * week's Sunday local-ISO date string (`getSundayISO` output, same shape
   * `defaultWeekStart` accepts). Does NOT fire on mount, and in a Sunday-first week does NOT
   * fire for a `select`-source date change inside the displayed week (e.g. day-column expand).
   * Below 7 days, and at 7 with `weekAlign="date"`, the payload is the Sunday of the new range's
   * first day (not the first column's date), and it fires whenever that Sunday changes, so a
   * select inside a date-aligned range that crosses a Sunday fires it. With a controlled
   * `date` it fires on the navigation request; a parent-driven `date` change never fires it.
   */
  readonly onWeekChange?: (weekStart: string) => void
  /**
   * Bump the identity of this value (e.g. a counter or timestamp) to force
   * `localEvents` to re-seed from the current `events` prop — for a consumer
   * that refetches server data and needs the calendar to pick it up without
   * remounting. Deferred while a drag is in progress (`dragMode.type !==
   * 'idle'`) and applied once the drag returns to idle, reading `events` as
   * of that later moment (not the value captured when the token changed).
   * Never affects the displayed week (`currentWeek`/`navDate`). Absent ⇒
   * zero behavior change (current once-seeded-then-optimistic-only behavior).
   */
  readonly resyncToken?: string | number
  readonly sleepEnabled?: boolean
  readonly sleepStart?: number
  readonly sleepEnd?: number
  /**
   * Per-day awake windows, exactly 7 entries, Sun-first. Each `{ wake, sleep }`
   * drives that day's union window and sleep-zone shading. The shading is visual only: a
   * drag- or tap-create starting in sleep hours opens the create form like anywhere else.
   * `wake`/`sleep` accept fractional hours (e.g. `6.5` = 6:30am) — the grid's
   * row range rounds outward (`floor`/`ceil`) to whole hours, while zone shading
   * uses the exact fractional value.
   * The union is cut at midnight like `hourStart` / `hourCount`: a `sleep` past 24 shows no rows
   * after 11pm.
   * A length other than 7 is ignored (dev warning); absent ⇒ unchanged behavior.
   */
  readonly dayWindows?: readonly DayWindow[]
  /**
   * Extra content in a chip's popover. A dialog opened from here closes the popover, so as it
   * closes its own focus return has no target: place focus yourself (see `onEventDelete`).
   */
  readonly renderEventPopover?: (event: CalendarEvent) => React.ReactNode
  readonly className?: string
}

function getSundayISO(date: Date): string {
  const d = new Date(date)
  d.setDate(d.getDate() - d.getDay())
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

/** A hover-shrunk chip keeps this share of its overlap-slot width. */
const HOVER_SHRINK_RATIO = 0.7

/** Float slack when asking whether a slot's right edge is the column's (fractions of 1). */
const COLUMN_EDGE_EPSILON = 1e-9

/** Side padding (8px) and the gap between chips (2px), less the 4px the trigger reaches. */
const CLAIM_SURROUND_PX = 6
/**
 * The narrowest overlap slot (px) whose chip still shows a title (#362) where its text size is
 * unknown (SSR, a hidden calendar): the 10px chip text's 2.15em claim plus its surround.
 */
const TITLE_FIT_PX = 28

/**
 * The narrowest overlap slot (px) whose chip still shows a title (#367): the claim in em of the
 * chip's own font size, plus its surround. A column too narrow to split a group at this cascades
 * it instead.
 */
function titleFitPx(fontPx: number, emojiFirst: boolean): number {
  const claim = emojiFirst ? EMOJI_TITLE_CLAIM_EM : TITLE_CLAIM_EM
  return Math.ceil(claim * fontPx + CLAIM_SURROUND_PX)
}

/** A day column's floors, as shares of its width; 0 where unmeasured (SSR, hidden). */
interface ColumnFloors {
  /** An overlap slot's title fit (#362). */
  readonly title: number
  /** A middle-day continuation strip's width (#423, #465). */
  readonly strip: number
  /** The continuation summary's width (#430). */
  readonly summary: number
}

const UNMEASURED: ColumnFloors = { title: 0, strip: 0, summary: 0 }

/**
 * Each day column's floors. The title fit follows the column's first chip's computed font size,
 * and takes the emoji claim where any of the day's titles starts with an emoji. The width is the
 * column's fractional content width from `observed` (the ResizeObserver's `contentRect`, the box a
 * chip's percentages resolve against; Safari 13.1-15.3 have no `contentBoxSize`), else its integer
 * `clientWidth` until the observer reports it: that rounds up as well as down, and a 52.6px column
 * read as 53 drew the summary's 24px target 23.8px wide (#476).
 */
function columnFloorShares(
  columns: readonly (HTMLDivElement | null)[],
  emojiDays: readonly boolean[],
  observed: ReadonlyMap<Element, number>,
): ColumnFloors[] {
  return emojiDays.map((emojiFirst, i) => {
    const column = columns[i]!
    const width = observed.get(column) ?? column.clientWidth
    if (width <= 0) return UNMEASURED
    const chip = column.querySelector('[data-chip-layer]')?.firstElementChild
    const fontPx = chip ? Number.parseFloat(getComputedStyle(chip).fontSize) : Number.NaN
    const fitPx =
      Number.isFinite(fontPx) && fontPx > 0 ? titleFitPx(fontPx, emojiFirst) : TITLE_FIT_PX
    return {
      title: fitPx / width,
      strip: STRIP_FLOOR_PX / width,
      summary: SUMMARY_FLOOR_PX / width,
    }
  })
}

function sameFloors(a: ColumnFloors, b: ColumnFloors): boolean {
  return a.title === b.title && a.strip === b.strip && a.summary === b.summary
}

/** A chip sits this far (px) inside its overlap slot on the left, and is this much (px) narrower. */
const CHIP_GUTTER_LEFT_PX = 1
const CHIP_GUTTER_WIDTH_PX = 2

/**
 * The chip a mouse/pen hovered the right edge of, with its UNSHRUNK box as offsets from its day
 * column, so a scroll of the grid (which moves the column, not the stored numbers) can't stale it.
 */
interface ShrunkChip {
  /** The chip's piece key (#466), not its event id, which a consumer id may share. */
  readonly key: string
  readonly dayIdx: number
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** The layout whose chip last shrank: only that chip animates its width, and only until a re-layout. */
interface AnimatedChip {
  readonly key: string
  readonly layouts: unknown
}

/**
 * The chip's unshrunk box from layout, as offsets from its day column: left and width from the
 * column's padding box (where a percentage resolves, so not its border) and the overlap slot, as
 * `getEventStyle` places them; top and height from the live box, which a width change never moves.
 * The live box itself can be part-grown while a restore transition runs.
 */
function layoutBox(
  column: HTMLElement,
  slot: EventSlot,
  live: DOMRect,
): Omit<ShrunkChip, 'key' | 'dayIdx'> {
  const columnRect = column.getBoundingClientRect()
  const inner = columnRect.width - (column.offsetWidth - column.clientWidth)
  return {
    left: slot.left * inner + CHIP_GUTTER_LEFT_PX,
    top: live.top - columnRect.top,
    width: slot.width * inner - CHIP_GUTTER_WIDTH_PX,
    height: live.height,
  }
}

/** An event's place in its day column from `buildOverlapLayout`: fractions of the width. */
interface EventSlot {
  readonly left: number
  readonly width: number
  readonly zIndex: number
}

function getEventStyle(
  slot: EventSlot,
  hourStart: number,
  hourCount: number,
  span: WallClockSpan,
  widthRatio = 1,
): React.CSSProperties {
  // Wall-clock minutes, like the gutter labels, so a 23- or 25-hour DST day doesn't shift chips.
  // The window always holds the drawn span (`extendHourWindow`, or `drawnSpan`'s clip). A chip
  // under its minimum height at the window's end sits up so it ends there, as layout has it.
  const windowStart = hourStart * MINUTES_PER_HOUR
  const windowMinutes = hourCount * MINUTES_PER_HOUR
  const top = ((span.start - windowStart) / windowMinutes) * 100
  const height = ((span.end - span.start) / windowMinutes) * 100
  return {
    position: 'absolute',
    top: `${top}%`,
    height: `${height}%`,
    left: `calc(${slot.left * 100}% + ${CHIP_GUTTER_LEFT_PX}px)`,
    width: `calc(${slot.width * widthRatio * 100}% - ${CHIP_GUTTER_WIDTH_PX}px)`,
    zIndex: slot.zIndex,
  }
}

interface TimeIndicatorProps {
  readonly hourStart: number
  readonly hourCount: number
}

function TimeIndicator({ hourStart, hourCount }: TimeIndicatorProps): React.ReactElement | null {
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    const id = setInterval(() => setNow(new Date()), MS_PER_MINUTE)
    return () => clearInterval(id)
  }, [])
  const top = ((now.getHours() - hourStart + now.getMinutes() / MINUTES_PER_HOUR) / hourCount) * 100
  if (top < 0 || top > 100) return null
  return (
    <div
      data-testid="time-indicator"
      role="presentation"
      className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
      style={{ top: `${top}%` }}
    >
      <div className="h-2 w-2 rounded-full bg-primary" />
      <div className="h-px flex-1 bg-primary" />
    </div>
  )
}

interface TimeGutterLabelProps {
  readonly hourStart: number
  readonly hourCount: number
  readonly use24h: boolean
}

function subscribeNever(): () => void {
  return () => undefined
}

function TimeGutterLabel({
  hourStart,
  hourCount,
  use24h,
}: TimeGutterLabelProps): React.ReactElement | null {
  // false on the server and the hydrating render, true after: no mismatched time line.
  const mounted = React.useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  )
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    const id = setInterval(() => setNow(new Date()), MS_PER_MINUTE)
    return () => clearInterval(id)
  }, [])
  if (!mounted) return null
  const top = ((now.getHours() - hourStart + now.getMinutes() / MINUTES_PER_HOUR) / hourCount) * 100
  if (top < 0 || top > 100) return null
  const h = now.getHours() % 12 || 12
  const h24 = String(now.getHours()).padStart(2, '0')
  const m = String(now.getMinutes()).padStart(2, '0')
  const period = now.getHours() < 12 ? 'AM' : 'PM'
  return (
    <div
      data-testid="time-gutter-label"
      aria-hidden="true"
      // Light: --accent on --background is 2.5:1, so the label takes the darker emerald
      // accent-subtle-foreground (#222); dark uses accent-text, which also clears AA in CarsickYak.
      className="pointer-events-none absolute right-1 z-20 rounded bg-background px-1 text-[9px] font-medium text-accent-subtle-foreground dark:text-accent-text"
      style={{ top: `${top}%`, transform: 'translateY(-50%)' }}
    >
      {use24h ? (
        `${h24}:${m}`
      ) : (
        <>
          {h}:{m} {period}
        </>
      )}
    </div>
  )
}

interface AllDayRowProps {
  readonly days: Date[]
  readonly events: readonly CalendarEvent[]
  readonly gridTemplateColumns: string
  /** Each drawn piece's key (#466): a consumer id may equal a generated one. */
  readonly pieceKey: (piece: CalendarEvent) => string
  /** Activates a piece the way a timed chip's `onClick` does; absent = inert, unfocusable chips. */
  readonly onPieceClick?: (piece: CalendarEvent) => void
  /** The word a locked event's accessible name carries, as on a timed chip. */
  readonly lockedLabel?: string
}

function AllDayRow({
  days,
  events,
  gridTemplateColumns,
  pieceKey,
  onPieceClick,
  lockedLabel = 'locked',
}: AllDayRowProps): React.ReactElement {
  return (
    <div className="grid border-b" style={{ gridTemplateColumns }}>
      <div className="border-r px-1 py-1 text-[10px] text-muted-foreground">All day</div>
      {days.map((day, i) => {
        const dayEvents = events.filter((e) =>
          coversLocalDay(new Date(e.start), new Date(e.end), day),
        )
        return (
          <div key={i} className="border-r px-0.5 py-0.5 last:border-r-0">
            {dayEvents.map((evt) => {
              const label = evt.title || '(No title)'
              // As on a timed chip; `day` is this cell's column, not the event's first day.
              const spoken = [
                day.toLocaleDateString('en-US', SPOKEN_DAY_NAME),
                ...(evt.completed === true ? ['completed'] : []),
                ...(evt.locked === true ? [lockedLabel] : []),
              ]
                .map((part) => `, ${part}`)
                .join('')
              const content = (
                <>
                  {label}
                  <span className="sr-only">{spoken}</span>
                </>
              )
              if (onPieceClick !== undefined) {
                // A native button: Enter / Space activate it, and its name starts with the visible title. Inset
                // calendar focus bands, as on timed chips: the cell clips and the next chip abuts.
                // A 44px target on touch, by height only: a phone's day column is narrower than 44px.
                return (
                  <button
                    key={pieceKey(evt)}
                    type="button"
                    className={cn(
                      // `relative` keeps the sr-only words inside the clip; loose, it scrolls the page.
                      'relative mb-0.5 block w-full cursor-pointer truncate text-left [@media(pointer:coarse)]:min-h-11',
                      FOCUS_BANDS,
                      eventColorVariants({ color: evt.color }),
                    )}
                    style={customColorStyle(evt.colorHex)}
                    onClick={() => onPieceClick(evt)}
                  >
                    {content}
                  </button>
                )
              }
              return (
                <div
                  key={pieceKey(evt)}
                  className={cn(
                    'relative mb-0.5 truncate',
                    eventColorVariants({ color: evt.color }),
                  )}
                  style={customColorStyle(evt.colorHex)}
                  aria-label={`${label}${spoken}`}
                >
                  {content}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

// Drawn by a ::before in place of the 3-letter label when the header button's content is under
// 2.4em wide (em of the button's own font, about 29px at text-xs; "Wed" is about 2.2em) (#416).
// Empty alt text keeps it out of the accessible name, which stays the 3-letter label; two letters
// keep Tue/Thu and Sat/Sun apart. Under 1.75em (the widest pair, "We" at weight 500, measures
// 1.55em in DejaVu Sans, so wider UI fonts still fit; a 200px viewport leaves 1.33em) not even that fits, so the short label is not drawn and only the date shows (#420).
const SHORT_DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
// A piece that covers its whole day, drawn as a strip (#381): it starts at local midnight and
// runs on to a later local day. A multi-day event's middle day, and also its first day where it
// starts at 00:00, or any timed event covering 0-24 (#425).
function coversWholeDay(event: CalendarEvent): boolean {
  const start = new Date(event.start)
  return (
    localDayStart(start).getTime() === start.getTime() &&
    localDayDiff(start, new Date(event.end)) > 0
  )
}

/** What a drawn piece's chip acts on (#460). */
interface PieceSource {
  /** A later day's continuation, which has no actions of its own. */
  readonly isOverflow: boolean
  /** A series instance, whose actions act on its series event. */
  readonly isRecur: boolean
  /** The id of the consumer event the piece was drawn for. */
  readonly originalId: string
  /** The whole event a continuation was split from (#427): else the piece itself. */
  readonly whole: CalendarEvent
  /**
   * The piece's React key and hover-shrink identity (#466): unique where a consumer id equals a
   * generated one, and stable across renders, as `drawnPieceKey` builds it.
   */
  readonly key: string
}

/**
 * What `onEventClick` says about the clicked piece, beside the piece itself (#383). Versioned
 * API: fields are only ever added.
 */
export interface CalendarEventClickInfo {
  /** The event as stored in `events`, with its real id, `start` and `end`. */
  readonly source: CalendarEvent
  /**
   * The whole occurrence the piece belongs to, never clipped to a day. A plain event, or a
   * continuation of one, is the stored event itself (`source`). A series instance (and each
   * continuation of one) is that instance: the series' times moved onto its day, under the
   * view's `<id>:recur:<date>` id.
   */
  readonly occurrence: CalendarEvent
  /** The piece is a later day's continuation of a multi-day occurrence. */
  readonly isOverflow: boolean
  /** The occurrence is a series instance (`recurrenceDays`), not the stored event's own. */
  readonly isRecurrence: boolean
}

/** Every piece the view draws, and what each one is, keyed by the piece object itself (#460). */
interface DrawnPieces {
  readonly allDay: readonly CalendarEvent[]
  readonly timed: readonly CalendarEvent[]
  readonly sources: ReadonlyMap<CalendarEvent, PieceSource>
}

// The pieces drawn for `events` on `days`: all-day events and their series instances, and timed
// ones split on every later day they cover. Each consumer event is expanded and split on its own,
// so every piece is known by the object it is (the consumer's own, or one the view made from it),
// never by its id: a consumer id may itself read like a generated one (`team:recur:2026-05-04`),
// beside an event under the rest of it or not (#460). The order is the one expanding and
// splitting the whole list at once gives.
function drawPieces(events: readonly CalendarEvent[], days: Date[]): DrawnPieces {
  const allDay: CalendarEvent[] = []
  const timed: CalendarEvent[] = []
  const sources = new Map<CalendarEvent, PieceSource>()
  for (const event of events) {
    const drawn = event.allDay ? allDay : timed
    for (const instance of expandRecurringEvents([event], days)) {
      const pieces = event.allDay ? [instance] : splitOvernightEvents([instance], days)
      for (const piece of pieces) {
        const isOverflow = piece !== instance
        sources.set(piece, {
          isOverflow,
          isRecur: !isOverflow && instance !== event,
          originalId: event.id,
          whole: instance,
          key: drawnPieceKey(piece, event.id),
        })
      }
      drawn.push(...pieces)
    }
  }
  return { allDay, timed, sources }
}

// The whole event a drawn piece was split from (#427), as a range: the piece itself unless it is
// a continuation.
function continuationOf(
  piece: CalendarEvent,
  sources: ReadonlyMap<CalendarEvent, PieceSource>,
): ChipContinuation {
  const { whole } = sources.get(piece)!
  return { start: whole.start, end: whole.end }
}

// A drawn piece's key (#466): its id, prefixed by the length of the consumer id it was drawn for.
// A generated id is that consumer id plus a suffix, so the pair names one piece even where a
// consumer id equals a generated one (`x:overflow:2026-05-04` beside a multi-day `x`), and it is
// rebuilt the same on every render, so a chip keeps its state when the pieces are remade.
function drawnPieceKey(piece: CalendarEvent, originalId: string): string {
  return `${originalId.length}:${piece.id}`
}

// The #430 list's order for a day's whole-day pieces: each by its own event's start (every piece
// starts at midnight), then title.
function continuationListOrder(
  pieces: readonly CalendarEvent[],
  sources: ReadonlyMap<CalendarEvent, PieceSource>,
): CalendarEvent[] {
  const startOf = (piece: CalendarEvent): number =>
    new Date(continuationOf(piece, sources).start).getTime()
  return [...pieces].sort((a, b) => startOf(a) - startOf(b) || a.title.localeCompare(b.title))
}

// The shown columns a series draws an instance in: its weekdays, never before its start day
// (#343, as `expandRecurringEvents`), so a drag ghost only lands where an instance is drawn.
function getRecurDayIndices(event: CalendarEvent, days: Date[]): number[] {
  if (!event.recurrenceDays || event.recurrenceDays.length === 0) return []
  const start = new Date(event.start)
  return days.reduce<number[]>((acc, day, idx) => {
    if (
      event.recurrenceDays!.includes(SHORT_DAY_NAMES[day.getDay()]) &&
      localDayDiff(start, day) >= 0
    )
      acc.push(idx)
    return acc
  }, [])
}

// Whole local-calendar days between `from` and `to` (positive when `to` is later).
function localDayDiff(from: Date, to: Date): number {
  return Math.round((localDayStart(to).getTime() - localDayStart(from).getTime()) / MS_PER_DAY)
}

// An instance on `days`, or on one of the `lookback` local days before them whose run reaches
// into them (#382): `splitOvernightEvents` then draws its continuation on the shown days. The
// look-back is the instance's own day span, so the work stays bounded by the shown days plus it.
function instanceDays(days: readonly Date[], lookback: number): Date[] {
  const first = days[0]!
  const before = Array.from(
    { length: lookback },
    (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() - lookback + i),
  )
  return [...before, ...days]
}

// One `:recur:<date>` instance per series weekday on `days` (or on a look-back day whose run
// reaches them), never before the series' own start day. Timed and all-day series expand alike
// (#407): an all-day instance keeps its local-midnight start and its day span.
function expandRecurringEvents(events: readonly CalendarEvent[], days: Date[]): CalendarEvent[] {
  const result: CalendarEvent[] = []
  for (const event of events) {
    const hasSeriesDays = !!event.recurrenceDays && event.recurrenceDays.length > 0
    if (
      !hasSeriesDays ||
      event.recurrenceDays!.includes(SHORT_DAY_NAMES[new Date(event.start).getDay()])
    ) {
      result.push(event)
    }
    if (!hasSeriesDays) continue
    const start = new Date(event.start)
    const end = new Date(event.end)
    const originalStartDate = formatDateISO(start)
    const endDayOffset = localDayDiff(start, end)
    const startHour = start.getHours()
    const startMinute = start.getMinutes()
    const endHour = end.getHours()
    const endMinute = end.getMinutes()
    for (const day of instanceDays(days, endDayOffset)) {
      const dayAbbr = SHORT_DAY_NAMES[day.getDay()]
      if (!event.recurrenceDays.includes(dayAbbr)) continue
      const dateStr = formatDateISO(day)
      if (dateStr === originalStartDate) continue
      if (localDayDiff(start, day) < 0) continue
      const instanceStart = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        startHour,
        startMinute,
      )
      const instanceEnd = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate() + endDayOffset,
        endHour,
        endMinute,
      )
      result.push({
        ...event,
        id: `${event.id}:recur:${dateStr}`,
        start: instanceStart.toISOString(),
        end: instanceEnd.toISOString(),
      })
    }
  }
  return result
}

// A continuation on every later local day an event covers that is shown (#378): each middle day
// runs midnight to midnight, the end day midnight to the event's end. Days are stepped on the
// local calendar (`new Date(y, m, d + i)`), so a DST day is still one day. `days` is one
// contiguous run of local days, so only the part of the span inside it is stepped: an event
// running for years costs no more than the shown days.
export function splitOvernightEvents(
  events: readonly CalendarEvent[],
  days: readonly Date[],
): CalendarEvent[] {
  const result: CalendarEvent[] = []
  for (const event of events) {
    result.push(event)
    const start = new Date(event.start)
    const end = new Date(event.end)
    const span = localDayDiff(start, end)
    const midnightAfter = (i: number): Date =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const firstShown = Math.max(1, localDayDiff(start, days[0]!))
    const lastShown = Math.min(span, localDayDiff(start, days[days.length - 1]!))
    for (let i = firstShown; i <= lastShown; i++) {
      const pieceStart = midnightAfter(i)
      // Ending exactly at midnight leaves nothing on the end day.
      if (pieceStart.getTime() === end.getTime()) continue
      result.push({
        ...event,
        id: `${event.id}:overflow:${formatDateISO(pieceStart)}`,
        start: pieceStart.toISOString(),
        end: i < span ? midnightAfter(i + 1).toISOString() : event.end,
      })
    }
  }
  return result
}

interface HourWindow {
  readonly hourStart: number
  readonly hourCount: number
}

/**
 * Grows a window to hold every timed event drawn on the grid (#269): the start down to the
 * earliest local start hour, the end up to the latest local end hour (24 for an event running
 * past midnight; never short of the chip's 15-minute minimum height), capped at 24.
 */
function extendHourWindow(base: HourWindow, events: readonly CalendarEvent[]): HourWindow {
  let first = base.hourStart
  let last = base.hourStart + base.hourCount
  for (const event of events) {
    const span = wallClockSpan(new Date(event.start), new Date(event.end))
    // An unparseable start or end (NaN) has no place on the grid to make room for.
    if (!Number.isFinite(span.start + span.end)) continue
    const startHour = span.start / MINUTES_PER_HOUR
    const endHour = span.end / MINUTES_PER_HOUR
    const shownEnd = Math.max(endHour, startHour + MIN_VISUAL_MINUTES / MINUTES_PER_HOUR)
    first = Math.min(first, Math.floor(startHour))
    last = Math.max(last, Math.min(HOURS_PER_DAY, Math.ceil(shownEnd)))
  }
  return { hourStart: first, hourCount: last - first }
}

function eventDurationSlots(event: CalendarEvent): number {
  const ms = new Date(event.end).getTime() - new Date(event.start).getTime()
  return Math.round(ms / (SLOT_MINS * MS_PER_MINUTE))
}

// `count` consecutive local days from `start` (`YYYY-MM-DD`).
function getRangeDays(start: string, count: number): Date[] {
  const first = new Date(`${start}T00:00:00`)
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(first)
    d.setDate(first.getDate() + i)
    return d
  })
}

function regionLabel(dayCount: number): string {
  if (dayCount === DAYS_PER_WEEK) return 'Week calendar'
  return dayCount === 1 ? 'Day calendar' : `${dayCount}-day calendar`
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/**
 * An hour boundary as the gutter and sleep-zone markers write it. Hour 24 is the midnight that
 * ends the day: "12am" in 12-hour mode, and "24:00" in 24-hour mode (the end-of-day convention,
 * so a window edge reads as the close of the day rather than as 00:00, its start). Hours 0-23
 * are unchanged. Exported for tests only; not part of the public barrel.
 */
export function formatHour(hour: number, use24h: boolean): string {
  if (use24h) return `${String(hour === 24 ? 24 : hour % 24).padStart(2, '0')}:00`
  const h = hour % 12 || 12
  return `${h}${hour % 24 < 12 ? 'am' : 'pm'}`
}

const SLOTS_PER_HOUR = 4
/** Where the keyboard create control starts an event on a day with no shown "now". */
const KEYBOARD_CREATE_HOUR = 9
/** The day part of that control's name, and of an all-day chip's: "Monday, May 4". */
const SPOKEN_DAY_NAME: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
}
const SLOT_MINS = 15
const DAYS_PER_WEEK = 7
const DAY_START_HOUR = 0
/**
 * Pointer travel (px) a chip press must exceed before a move-drag engages. Below
 * this, a press-release is treated as a plain click so the chip's Radix popover
 * opens. Kept just under the √13 ≈ 3.6 px travel that the existing move-commit
 * guard test relies on, while still rejecting sub-pixel pointer jitter.
 */
const DRAG_SLOP_PX = 3
/**
 * A library date-select's target day, that day's range start and its column, held until the
 * controlled `date` echoes the day or the range start (a parent normalising to `onWeekChange`'s
 * value).
 */
interface PendingEcho {
  readonly day: string
  readonly rangeStart: string
  readonly index: number
}

/** Day counts where `expandedDate` widens a column (#339). */
const EXPANDED_DATE_DAY_COUNTS: readonly number[] = [3, DAYS_PER_WEEK]
/** No column shrinks below this (px) while `expandedDate` widens one. */
const EXPANDED_MIN_COLUMN_PX = 40
/** The widened column's share against the others' 1fr. */
const EXPANDED_COLUMN_FR = 2
/** Horizontal travel (px) a touch release must reach to count as a swipe. */
const SWIPE_MIN_PX = 48
/** A swipe's |dx| must exceed this multiple of its |dy|. */
const SWIPE_AXIS_RATIO = 1.5
/** A touch press on a cell must be held this long (ms) before drag-create arms. */
const TOUCH_HOLD_MS = 250
/** Finger travel (px) before the hold that cancels a pending touch create. */
const TOUCH_HOLD_SLOP_PX = 10
/** A held chip moves only past the chip's 8px long-press slop, so wobble never drags it. */
const TOUCH_MOVE_MIN_PX = 9

function isProductionEnv(): boolean {
  return (
    (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env?.NODE_ENV ===
    'production'
  )
}

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function timeToSlot(iso: string): number {
  const d = new Date(iso)
  return d.getHours() * SLOTS_PER_HOUR + Math.floor(d.getMinutes() / SLOT_MINS)
}

// A move's start slot, floored at 00:00 of the target day (#351): a press offset taller than the
// pointer's distance from the grid top would otherwise go negative and build an invalid ISO.
function movedStartSlot(currentSlot: number, slotOffset: number): number {
  return Math.max(0, currentSlot - slotOffset)
}

// A move that only changes the day keeps the minutes its 15-minute slot cannot hold (9:10, not
// 9:00); one that changes the time snaps to the slot.
function minutesKept(event: CalendarEvent, movedSlot: number): number {
  return movedSlot === timeToSlot(event.start) ? new Date(event.start).getMinutes() % SLOT_MINS : 0
}

/** Where the move ghost starts: exactly where the drop lands. */
function movedGhostStart(mode: {
  readonly event: CalendarEvent
  readonly currentSlot: number
  readonly slotOffset: number
}): number {
  const slot = movedStartSlot(mode.currentSlot, mode.slotOffset)
  return slot + minutesKept(mode.event, slot) / SLOT_MINS
}

// The instant (`toISOString()`, #399) of a slot on local day `datePart`. Slot 96 (the bottom of
// the day) rolls over to the next day's 00:00 via setHours — never the `T24:00:00` spelling (#360).
function slotToTime(slot: number, datePart: string): string {
  const d = new Date(`${datePart}T00:00:00`)
  d.setHours(Math.floor(slot / SLOTS_PER_HOUR), (slot % SLOTS_PER_HOUR) * SLOT_MINS)
  return d.toISOString()
}

// An end slot: an event ending at exact local midnight of a later local day than its start ends at
// the bottom of the grid (slot 96), not slot 0. A same-day 00:00 end stays slot 0.
function endToSlot(end: string, start: string): number {
  const endDate = new Date(end)
  const slot = timeToSlot(end)
  return slot === 0 && endDate.getMinutes() === 0 && localDayDiff(new Date(start), endDate) > 0
    ? HOURS_PER_DAY * SLOTS_PER_HOUR
    : slot
}

type ResizeDrag = Extract<DragMode, { type: 'resizing-end' | 'resizing-start' }>

// The last slot of a day column, where a press on the end handle of a later-day end is seeded.
const LAST_SLOT = HOURS_PER_DAY * SLOTS_PER_HOUR - 1

// The slot a resize drag is seeded on: the press slot, except a later-day end, which seeds the
// column bottom (#375). The press slot itself is kept on the drag, so jitter is measured from where
// the pointer pressed; resizedEnd / resizedStart clamp the commit so an edge never crosses the other.
function resizeSeed(event: CalendarEvent, edge: 'start' | 'end', pressSlot: number): number {
  return edge === 'end' && localDayDiff(new Date(event.start), new Date(event.end)) > 0
    ? LAST_SLOT
    : pressSlot
}

// The column date a resize commits against.
function resizeDateStr(drag: ResizeDrag, days: Date[]): string {
  return drag.isRecurDrag
    ? formatDateISO(new Date(drag.event.start))
    : formatDateISO(days[drag.dayIdx])
}

// A resize-end never inverts the event (#365): the end edge stops one slot after the start, always
// in the start's column. The resize-end commit reads this slot; resize-start commits via
// resizedStart, which clamps by instants.
function resizeSlot(drag: ResizeDrag): number {
  return Math.max(drag.currentSlot, timeToSlot(drag.event.start))
}

// The end a resize-end commits. A press-release that never left its press slot keeps the end
// (#375); a drag commits the slot's end, so a later-day end dragged back to the column bottom ends
// at that day's midnight. At least one slot duration after the start (a start inside a slot, 10:10,
// would otherwise leave 5 minutes).
function resizedEnd(drag: ResizeDrag, days: Date[]): string {
  if (!drag.moved) return drag.event.end
  const end = slotToTime(resizeSlot(drag) + 1, resizeDateStr(drag, days))
  const earliest = new Date(new Date(drag.event.start).getTime() + SLOT_MINS * MS_PER_MINUTE)
  return new Date(end) < earliest ? earliest.toISOString() : end
}

/** Two ISO strings name the same instant, whatever format each is written in. */
function sameInstant(a: string, b: string): boolean {
  return new Date(a).getTime() === new Date(b).getTime()
}

// The start a resize-start commits, mirroring resizedEnd. A press-release keeps the start (#375);
// a drag commits the slot's start, at most one slot duration before the end (#388: clamping by
// slot rounded an end inside a slot down, so 10:00-10:10 committed 09:45), but never above the
// column day's 00:00.
function resizedStart(drag: ResizeDrag, days: Date[]): string {
  if (!drag.moved) return drag.event.start
  const dateStr = resizeDateStr(drag, days)
  const start = slotToTime(drag.currentSlot, dateStr)
  const latest = new Date(
    Math.max(
      new Date(drag.event.end).getTime() - SLOT_MINS * MS_PER_MINUTE,
      new Date(`${dateStr}T00:00:00`).getTime(),
    ),
  )
  return new Date(start) > latest ? latest.toISOString() : start
}

// The fractional slot of an instant on the column day `dateStr`, read off its local wall clock
// (as the commit sets it; elapsed time since midnight is an hour off on a DST day), so a ghost edge
// can sit between slot lines (a 10:10 end is slot 40.67). A later-day instant is the column bottom;
// an earlier-day instant reads its time of day (resize handles only draw in the start's column).
function wallClockSlot(iso: string, dateStr: string): number {
  return wallClockSpan(new Date(`${dateStr}T00:00:00`), new Date(iso)).end / SLOT_MINS
}

// The span a resize ghost draws, in fractional slots, read off the instants a release would commit
// (resizedStart / resizedEnd), so the ghost never disagrees with the commit.
function resizeGhostSpan(drag: ResizeDrag, days: Date[]): { start: number; end: number } {
  const dateStr = resizeDateStr(drag, days)
  return drag.type === 'resizing-end'
    ? {
        start: wallClockSlot(drag.event.start, dateStr),
        end: wallClockSlot(resizedEnd(drag, days), dateStr),
      }
    : {
        start: wallClockSlot(resizedStart(drag, days), dateStr),
        end: wallClockSlot(drag.event.end, dateStr),
      }
}

interface PendingCreate {
  startDayIdx: number
  currentDayIdx: number
  date: string
  startSlot: number
  endSlot: number
  /**
   * Monotonic id per open — keys the create form so a controlled re-open with new
   * seed values remounts (and thus re-seeds) even while a popover is already open.
   */
  openId: number
  /** Present only for a controlled (`createRequest`) open — drives dismiss vs submit. */
  controlled?: boolean
  /** Preselected activity for a controlled open. */
  activityId?: string | null
  /** Field-seed overrides for a controlled open. */
  draft?: EventCreateDraftSeed
}

/**
 * A move-drag that has been armed on pointerdown but not yet engaged. `engage`
 * transitions the drag state machine into `moving`; it is only invoked once the
 * pointer travels `minPx` from the recorded origin.
 */
interface PendingDrag {
  readonly originX: number
  readonly originY: number
  /** Travel (px) that turns the press into a drag. */
  readonly minPx: number
  readonly engage: () => void
}

/** Where a touch pointer went down. */
interface TouchOrigin {
  readonly pointerId: number
  readonly x: number
  readonly y: number
}

/** A touch create or move waiting out `TOUCH_HOLD_MS`. */
interface PendingTouchHold extends TouchOrigin {
  readonly timer: ReturnType<typeof setTimeout>
  /** A lift before the hold elapses, without having moved. */
  readonly tap?: () => void
}

/** A press on an empty cell: it clears the selection when it ends, unless it was a scroll. */
interface CellPress extends TouchOrigin {
  readonly touch: boolean
  moved: boolean
}

function formatDateISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

/**
 * Time-grid calendar (1-7 day columns). Dragging across empty cells creates an event:
 * a plain mouse / pen / touch hold-drag stays in the start day (time range only),
 * Shift held during the drag creates across the days it crosses.
 *
 * Events starting together split their column, until a column is too narrow for each to show a
 * title (a phone's 7-day week): the group then cascades, the first keeping the column and the
 * rest drawn over it (#362). The width a title needs follows the chip's computed font size and
 * its claim (#367). A chip a cascade covers has only a few px of its own to touch; on touch,
 * tapping its day header expands that column (3fr, so the `expandedDate` prop's 2fr column is
 * not the same path), which lays a pair out as columns again, and a letter-titled triple just
 * barely. A group of 4 or more still cascades in the expanded column below a ~390px grid, and
 * its covered chips stay hard to hit by touch. Pointer, keyboard and screen readers reach every chip
 * as they are.
 */
export function WeekCalendarView({
  defaultWeekStart,
  dayCount = DAYS_PER_WEEK,
  weekAlign = 'sunday',
  expandedDate,
  date,
  onDateChange,
  onExpandedDayChange,
  hideNav = false,
  swipeNavigation = true,
  selectedEventIds,
  defaultSelectedEventIds,
  onSelectedEventIdsChange,
  selectionToolbar,
  confirmLockedChange,
  events,
  hourStart = 8,
  hourCount = 14,
  fixedWindow = false,
  hourHeight = 56,
  use24h = false,
  onEventClick,
  onEventEdit,
  onEventDelete,
  onEventToggleComplete,
  onEventToggleLock,
  lockLabel,
  unlockLabel,
  lockedLabel,
  onEventEditActivity,
  onEventDuplicate,
  onEventCreate,
  hoverShrinkCreate = false,
  createRequest,
  onCreateRequestDismiss,
  createActivityOptions,
  onCreateActivityRequest,
  onCreateMoreOptions,
  createMoreOptionsLabel,
  onEventMove,
  onEventResize,
  onEventRestore,
  onWeekChange,
  resyncToken,
  sleepEnabled,
  sleepStart,
  sleepEnd,
  dayWindows,
  renderEventPopover,
  className,
}: WeekCalendarViewProps): React.JSX.Element {
  const [internalDate, setInternalDate] = React.useState<Date>(() =>
    defaultWeekStart ? new Date(`${defaultWeekStart}T00:00:00`) : new Date(),
  )
  const navDate = date ?? internalDate
  // A Sunday-first week; with `weekAlign="date"` a 7-day range starts on the anchor like below 7.
  const sundayWeek = dayCount === DAYS_PER_WEEK && weekAlign === 'sunday'
  // The displayed range's first day's Sunday — the `onWeekChange` payload and, in a Sunday-first
  // week, the range start.
  const currentWeek = getSundayISO(navDate)
  const rangeStart = sundayWeek ? currentWeek : formatDateISO(navDate)

  const rangeStartOf = (d: Date): string => (sundayWeek ? getSundayISO(d) : formatDateISO(d))

  function handleDateChange(next: Date, source: CalendarNavSource): void {
    setInternalDate(next)
    onDateChange?.(next, source)
    const nextWeek = getSundayISO(next)
    if (nextWeek !== currentWeek) onWeekChange?.(nextWeek)
    if (source === 'select') {
      // The chosen day's column: its weekday in a Sunday-first week, the range start otherwise.
      const index = sundayWeek ? next.getDay() : 0
      if (date) {
        // Controlled: the parent may ignore the move, so the column widens only once `date`
        // arrives at the chosen day, maybe in a later render (#358).
        setPendingEcho({ day: formatDateISO(next), rangeStart: rangeStartOf(next), index })
      } else {
        setExpandedDayIndex(index)
        setPendingEcho(null)
      }
    } else {
      setExpandedDayIndex(null)
      setPendingEcho(null)
    }
  }

  const days = React.useMemo(() => getRangeDays(rangeStart, dayCount), [rangeStart, dayCount])
  const [today, setToday] = React.useState(() => new Date())
  React.useEffect(() => {
    const msUntilMidnight = () => {
      const now = new Date()
      return (
        new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()
      )
    }
    const id = setTimeout(() => setToday(new Date()), msUntilMidnight())
    return () => clearTimeout(id)
  }, [today])

  const [localEvents, setLocalEvents] = React.useState<readonly CalendarEvent[]>(() => events)

  // Each drawn piece's source (#460): what its chip acts on, and a continuation's whole event, for
  // the #430 list's order and the popover's range (#427).
  const {
    allDay: allDayEvents,
    timed: timedEvents,
    sources: pieceSources,
  } = React.useMemo(() => drawPieces(localEvents, days), [localEvents, days])
  const todayInWeek = React.useMemo(() => days.some((d) => isSameDay(d, today)), [days, today])
  const [expandedDayIndex, setExpandedDayIndex] = React.useState<number | null>(null)
  // A header expansion yields to the app: it clears when `expandedDate`, `dayCount` or
  // `weekAlign` change, or `date` moves the visible range (#355). Keyed on prop values only, so
  // library navigation of an uncontrolled view never triggers it.
  const propRange = date ? rangeStartOf(date) : ''
  const propDay = date ? formatDateISO(date) : ''
  const propRest = `${dayCount}|${weekAlign}|${expandedDate ?? ''}`
  const [seen, setSeen] = React.useState({ range: propRange, day: propDay, rest: propRest })
  const [pendingEcho, setPendingEcho] = React.useState<PendingEcho | null>(null)
  if (seen.range !== propRange || seen.day !== propDay || seen.rest !== propRest) {
    setSeen({ range: propRange, day: propDay, rest: propRest })
    setPendingEcho(null)
    if (
      seen.rest === propRest &&
      pendingEcho !== null &&
      (propDay === pendingEcho.day || propDay === pendingEcho.rangeStart)
    ) {
      setExpandedDayIndex(pendingEcho.index)
    } else if (seen.range !== propRange || seen.rest !== propRest) {
      setExpandedDayIndex(null)
    }
  }

  // Report the header expansion (#363) from an effect, keyed on the expanded local day so a
  // repeat or the initial render stays silent. The latest callback is read through a ref.
  const expandedDay = expandedDayIndex === null ? null : days[expandedDayIndex]
  const expandedKey = expandedDay ? formatDateISO(expandedDay) : null
  const reportedKey = React.useRef<string | null>(null)
  const onExpandedDayChangeRef = React.useRef(onExpandedDayChange)
  React.useEffect(() => {
    onExpandedDayChangeRef.current = onExpandedDayChange
  }, [onExpandedDayChange])
  React.useEffect(() => {
    if (expandedKey === reportedKey.current) return
    reportedKey.current = expandedKey
    onExpandedDayChangeRef.current?.(
      expandedKey === null ? null : new Date(`${expandedKey}T00:00:00`),
    )
  }, [expandedKey])

  // `expandedDate`'s column, matched on each column's local day; -1 when it doesn't apply.
  const widenedIdx = EXPANDED_DATE_DAY_COUNTS.includes(dayCount)
    ? days.findIndex((d) => formatDateISO(d) === expandedDate)
    : -1

  const gridTemplateColumns = React.useMemo(() => {
    if (expandedDayIndex === null && widenedIdx !== -1) {
      // A fixed minimum, not `1fr`'s content-based one, so every row resolves the same widths.
      const track = (fr: number): string => `minmax(${EXPANDED_MIN_COLUMN_PX}px, ${fr}fr)`
      return `3rem ${days.map((_, i) => track(i === widenedIdx ? EXPANDED_COLUMN_FR : 1)).join(' ')}`
    }
    // `minmax(0, …)`: a bare `1fr` keeps a content minimum, so a `truncate` all-day title
    // widened its column in the all-day row's own grid and misaligned it (#348).
    const cols = Array.from({ length: dayCount }, (_, i) =>
      i === expandedDayIndex ? 'minmax(0, 3fr)' : 'minmax(0, 1fr)',
    ).join(' ')
    return `3rem ${cols}`
  }, [expandedDayIndex, dayCount, widenedIdx, days])

  const [dragMode, dragActions] = useDragState()
  const [shrunk, setShrunk] = React.useState<ShrunkChip | null>(null)
  const [animated, setAnimated] = React.useState<AnimatedChip | null>(null)
  const edgeHoverEnabled = hoverShrinkCreate && onEventCreate !== undefined
  // Turning the feature off drops any shrink, so turning it back on starts clean.
  if (!edgeHoverEnabled && shrunk !== null) setShrunk(null)

  // resyncToken: re-seed localEvents from the current `events` prop on identity change.
  // Deferred while a drag is active so an in-flight drag's local optimistic state isn't
  // clobbered mid-gesture; applied once the drag returns to idle, reading `events` as of
  // that later moment via the second effect's own closure (not captured at token-change time).
  const [seenResyncToken, setSeenResyncToken] = React.useState(resyncToken)
  const [resyncPending, setResyncPending] = React.useState(false)
  if (resyncToken !== seenResyncToken) {
    setSeenResyncToken(resyncToken)
    if (dragMode.type === 'idle') {
      setLocalEvents(events)
    } else {
      setResyncPending(true)
    }
  } else if (resyncPending && dragMode.type === 'idle') {
    setResyncPending(false)
    setLocalEvents(events)
  }

  const gridRef = React.useRef<HTMLDivElement>(null)
  // The clientY of the last press in the grid, recorded in the capture phase so it is set before a
  // chip's resize handle reports the press (#375): a resize is seeded on the slot under it.
  const pressYRef = React.useRef(0)
  const dayColRefs = React.useRef<Array<HTMLDivElement | null>>([])
  const pendingDragRef = React.useRef<PendingDrag | null>(null)
  const swipeActive = swipeNavigation && dayCount < DAYS_PER_WEEK
  const cellTouchAction: React.CSSProperties['touchAction'] = swipeActive
    ? 'pan-y'
    : !swipeNavigation && onEventCreate !== undefined
      ? 'none'
      : undefined
  const swipeOriginRef = React.useRef<TouchOrigin | null>(null)
  const touchHoldRef = React.useRef<PendingTouchHold | null>(null)
  const touchArmedRef = React.useRef(false)
  const cellPressRef = React.useRef<CellPress | null>(null)
  const pressPointerRef = React.useRef({ pointerId: 0, type: '', x: 0 })
  // The pointer that began the latest create, move or resize.
  const gestureRef = React.useRef({ pointerId: -1, type: '' })
  // Presses on the calendar still held: pointer id to pointer type.
  const pointersDownRef = React.useRef(new Map<number, string>())
  // Set once a gesture is cancelled under held pointers: nothing starts until all are up.
  const blockedRef = React.useRef(false)
  const rootRef = React.useRef<HTMLDivElement | null>(null)

  function cancelTouchHold(): void {
    if (touchHoldRef.current !== null) clearTimeout(touchHoldRef.current.timer)
    touchHoldRef.current = null
  }

  // Touch waits out a hold before drawing or moving, so a scroll or swipe never does either.
  function startTouchHold(press: TouchOrigin, arm: () => void, tap?: () => void): void {
    cancelTouchHold()
    touchHoldRef.current = {
      ...press,
      tap,
      timer: setTimeout(() => {
        touchHoldRef.current = null
        touchArmedRef.current = true
        swipeOriginRef.current = null
        arm()
      }, TOUCH_HOLD_MS),
    }
  }

  React.useEffect(() => {
    const grid = gridRef.current!
    // Non-passive so preventDefault can stop the page scrolling under an armed touch drag.
    function onTouchMove(e: TouchEvent): void {
      if (touchArmedRef.current) e.preventDefault()
    }
    grid.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      grid.removeEventListener('touchmove', onTouchMove)
      if (touchHoldRef.current !== null) clearTimeout(touchHoldRef.current.timer)
    }
  }, [])

  React.useEffect(() => {
    // A press on a chip released outside the grid never reaches the grid's pointerup (only a
    // create captures the pointer): cancel the pending or engaged move / resize, committing nothing.
    function endPendingDrag(e: PointerEvent): void {
      endBlockedPress()
      // Another pointer's release (or cancel) is not the gesture's end (#617).
      if (gestureRef.current.pointerId !== e.pointerId) return
      pendingDragRef.current = null
      cellPressRef.current = null
      if (touchHoldRef.current !== null) clearTimeout(touchHoldRef.current.timer)
      touchHoldRef.current = null
      touchArmedRef.current = false
      // A pointerup dispatched on `window` itself has no Node target: leave the drag alone.
      const releasedOutside = e.target instanceof Node && !gridRef.current!.contains(e.target)
      if (e.type === 'pointercancel' || releasedOutside) dragActions.reset()
    }
    // Captured, so every handler below sees the released pointer as already up.
    function forgetPointer(e: PointerEvent): void {
      pointersDownRef.current.delete(e.pointerId)
    }
    // After every other handler: the last release still belongs to the cancelled gesture.
    function endBlockedPress(): void {
      if (!blockedRef.current) return
      setTimeout(armClickGuard(document), CLICK_GUARD_EXPIRY_MS)
      blockedRef.current = pointersDownRef.current.size > 0
    }
    window.addEventListener('pointerup', forgetPointer, true)
    window.addEventListener('pointercancel', forgetPointer, true)
    window.addEventListener('pointerup', endPendingDrag)
    window.addEventListener('pointercancel', endPendingDrag)
    return () => {
      window.removeEventListener('pointerup', forgetPointer, true)
      window.removeEventListener('pointercancel', forgetPointer, true)
      window.removeEventListener('pointerup', endPendingDrag)
      window.removeEventListener('pointercancel', endPendingDrag)
    }
  }, [dragActions])

  function gestureBusy(): boolean {
    return (
      dragMode.type !== 'idle' ||
      pendingDragRef.current !== null ||
      touchHoldRef.current !== null ||
      touchArmedRef.current
    )
  }

  // Another pointer neither steers, ends nor replaces the gesture in progress.
  function isIgnoredPointer(pointerId: number): boolean {
    return blockedRef.current || (gestureBusy() && gestureRef.current.pointerId !== pointerId)
  }

  // Drops the gesture in progress and saves nothing.
  function cancelGesture(): void {
    swipeOriginRef.current = null
    cancelTouchHold()
    touchArmedRef.current = false
    cellPressRef.current = null
    pendingDragRef.current = null
    dragActions.reset()
    blockedRef.current = pointersDownRef.current.size > 0
  }

  function handleRootPointerDown(e: React.PointerEvent): void {
    pointerInputRef.current = true
    // A portalled popover's press reaches here through React, but is not on the calendar.
    if (!rootRef.current!.contains(e.target as Node)) return
    const down = pointersDownRef.current
    const { pointerId, type } = gestureRef.current
    const secondFinger =
      type === 'touch' && e.pointerType === 'touch' && pointerId !== e.pointerId && gestureBusy()
    // A primary press is the only one of its type, so any other was released unseen.
    if (e.isPrimary) {
      for (const [id, downType] of down) if (downType === e.pointerType) down.delete(id)
      if (down.size === 0) blockedRef.current = false
      if (secondFinger) cancelGesture()
      // The menu a right-click opens can swallow its release, leaving the button down for good.
      if (!(e.button > 0)) down.set(e.pointerId, e.pointerType)
      return
    }
    down.set(e.pointerId, e.pointerType)
    if (secondFinger) cancelGesture()
  }

  // Days changed under a held gesture: its drop would save on a day nobody aimed at.
  const rangeKey = `${formatDateISO(days[0])}/${dayCount}`
  const gestureRangeRef = React.useRef(rangeKey)
  React.useLayoutEffect(() => {
    if (gestureRangeRef.current === rangeKey) return
    gestureRangeRef.current = rangeKey
    if (gestureBusy() || swipeOriginRef.current !== null) cancelGesture()
  })

  // A finger waits out the hold, which shows the drag ghost; travel past the threshold then drags.
  function holdThenDrag(press: TouchOrigin, drag: PendingDrag): void {
    startTouchHold(press, () => {
      pendingDragRef.current = drag
      drag.engage()
    })
  }

  function startSwipe(e: React.PointerEvent): void {
    if (swipeActive && e.pointerType === 'touch' && !isIgnoredPointer(e.pointerId)) {
      swipeOriginRef.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY }
    }
  }

  function handleSwipeEnd(e: React.PointerEvent): void {
    const origin = swipeOriginRef.current
    swipeOriginRef.current = null
    if (origin === null || origin.pointerId !== e.pointerId) return
    const dx = e.clientX - origin.x
    const dy = e.clientY - origin.y
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= SWIPE_AXIS_RATIO * Math.abs(dy)) return
    const next = new Date(navDate)
    next.setDate(next.getDate() + (dx < 0 ? dayCount : -dayCount))
    handleDateChange(next, dx < 0 ? 'next' : 'prev')
  }

  function handleTouchCancel(e: React.PointerEvent): void {
    if (swipeOriginRef.current?.pointerId === e.pointerId) swipeOriginRef.current = null
    // A cancel of another pointer is not the gesture's cancel.
    if (gestureBusy() && gestureRef.current.pointerId === e.pointerId) cancelGesture()
  }

  function handleCellPointerDown(e: React.PointerEvent, dayIdx: number, hourIdx: number): void {
    if (e.button > 0 || isIgnoredPointer(e.pointerId)) return
    gestureRef.current = { pointerId: e.pointerId, type: e.pointerType }
    const press = { pointerId: e.pointerId, x: e.clientX, y: e.clientY }
    cellPressRef.current = { ...press, touch: e.pointerType === 'touch', moved: false }
    startSwipe(e)
    if (onEventCreate === undefined) return
    const slot =
      (effectiveHourStart + hourIdx) * SLOTS_PER_HOUR +
      Math.floor((e.nativeEvent.offsetY / hourHeight) * SLOTS_PER_HOUR)
    if (swipeNavigation && e.pointerType === 'touch') {
      // A tap creates only on the full week; below 7 days it takes the hold, as before.
      const tap = (): void =>
        openPendingCreate({
          startDayIdx: dayIdx,
          currentDayIdx: dayIdx,
          date: formatDateISO(days[dayIdx]),
          startSlot: slot,
          endSlot: slot + 1,
        })
      startTouchHold(
        press,
        () => dragActions.startCreate(dayIdx, slot),
        swipeActive ? undefined : tap,
      )
      return
    }
    dragActions.startCreate(dayIdx, slot)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const [pendingCreate, setPendingCreate] = React.useState<PendingCreate | null>(null)
  const openSeqRef = React.useRef(0)

  function openPendingCreate(pending: Omit<PendingCreate, 'openId'>): void {
    openSeqRef.current += 1
    createReturnRef.current = null
    setPendingCreate({ ...pending, openId: openSeqRef.current })
  }

  // The keyboard create control: one tab stop, on the day last focused, else today.
  const [createDay, setCreateDay] = React.useState<number | null>(null)
  const createButtonRefs = React.useRef<(HTMLButtonElement | null)[]>([])
  // Set only while the popover was opened from that control: where its close returns focus.
  const createReturnRef = React.useRef<HTMLButtonElement | null>(null)
  const createReturnFocus = useReturnFocus(createReturnRef)
  const createTabDay = Math.min(
    createDay ??
      Math.max(
        0,
        days.findIndex((d) => isSameDay(d, today)),
      ),
    days.length - 1,
  )

  function openKeyboardCreate(dayIdx: number, control: HTMLButtonElement): void {
    const first = effectiveHourStart * SLOTS_PER_HOUR
    const last = first + effectiveHourCount * SLOTS_PER_HOUR
    const now = new Date()
    const nowSlot = (now.getHours() + now.getMinutes() / MINUTES_PER_HOUR) * SLOTS_PER_HOUR
    const nowShown = isSameDay(days[dayIdx]!, now) && nowSlot >= first && nowSlot < last
    const wanted = nowShown ? Math.ceil(nowSlot) : KEYBOARD_CREATE_HOUR * SLOTS_PER_HOUR
    const startSlot = Math.max(first, Math.min(wanted, last - SLOTS_PER_HOUR))
    openPendingCreate({
      startDayIdx: dayIdx,
      currentDayIdx: dayIdx,
      date: formatDateISO(days[dayIdx]!),
      startSlot,
      endSlot: startSlot + SLOTS_PER_HOUR,
    })
    createReturnRef.current = control
  }

  function handleCreateKeyDown(e: React.KeyboardEvent, dayIdx: number): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    createButtonRefs.current[dayIdx + (e.key === 'ArrowLeft' ? -1 : 1)]?.focus()
  }

  // Close the create popover; fire `onCreateRequestDismiss` only for a controlled
  // (`createRequest`) open that closed WITHOUT submit (Cancel/Escape/outside click).
  function closePendingCreate(dismissed: boolean): void {
    const wasControlled = pendingCreate?.controlled === true
    setPendingCreate(null)
    if (dismissed && wasControlled) onCreateRequestDismiss?.()
  }

  // Controlled reopen: on a transition to a non-null `createRequest`, open the
  // create popover at the slot. Day membership and time-of-day slots are derived
  // from parsed-Date LOCAL getters (`timeToSlot`, `formatDateISO`) — never string
  // slicing — per the local-wall-clock ISO-instant invariant.
  const prevCreateRequestRef = React.useRef<CreateRequest | null | undefined>(createRequest)
  React.useEffect(() => {
    const prev = prevCreateRequestRef.current
    prevCreateRequestRef.current = createRequest
    if (createRequest == null || createRequest === prev) return
    const startDate = new Date(createRequest.slot.start)
    const dayIdx = days.findIndex((d) => formatDateISO(d) === formatDateISO(startDate))
    if (dayIdx === -1) return
    openPendingCreate({
      startDayIdx: dayIdx,
      currentDayIdx: dayIdx,
      date: formatDateISO(startDate),
      startSlot: timeToSlot(createRequest.slot.start),
      endSlot: endToSlot(createRequest.slot.end, createRequest.slot.start),
      controlled: true,
      activityId: createRequest.activityId ?? null,
      draft: createRequest.draft,
    })
  }, [createRequest, days])

  function handleEventCreate(event: Omit<CalendarEvent, 'id'>): void {
    setLocalEvents((prev) => [...prev, { ...event, id: generateId() }])
    onEventCreate?.(event)
  }

  function handleEventEdit(event: CalendarEvent): void {
    setLocalEvents((prev) => prev.map((e) => (e.id === event.id ? event : e)))
    onEventEdit?.(event)
  }

  function handleEventToggleComplete(event: CalendarEvent): void {
    const toggled: CalendarEvent = { ...event, completed: !event.completed }
    setLocalEvents((prev) => prev.map((e) => (e.id === toggled.id ? toggled : e)))
    onEventToggleComplete?.(toggled)
  }

  function handleEventToggleLock(event: CalendarEvent): void {
    const toggled: CalendarEvent = { ...event, locked: !event.locked }
    setLocalEvents((prev) => prev.map((e) => (e.id === toggled.id ? toggled : e)))
    onEventToggleLock?.(toggled)
  }

  const deletedHistoryRef = React.useRef<CalendarEvent[]>([])
  // Whether the last input on the view was a pointer: focus is then left alone after a delete,
  // since moving it would reveal a neighbour chip's buttons under no hover.
  const pointerInputRef = React.useRef(false)
  // The start of a piece just deleted, until the commit that removes it.
  const deletedStartRef = React.useRef<string | null>(null)

  function noteDeleted(piece: CalendarEvent): void {
    if (!pointerInputRef.current) deletedStartRef.current = piece.start
  }

  // A delete removes the control that had focus. Hand it to the chip after the deleted one on its
  // day (else the one before), else the day header, else the grid.
  useIsomorphicLayoutEffect(() => {
    const start = deletedStartRef.current
    if (start === null) return
    deletedStartRef.current = null
    const grid = gridRef.current!
    if (grid.ownerDocument.activeElement !== grid.ownerDocument.body) return
    const day = formatDateISO(new Date(start))
    const dayIdx = days.findIndex((d) => formatDateISO(d) === day)
    const startOf = (chip: HTMLElement): number =>
      Date.parse(chip.parentElement!.dataset.pieceStart!)
    const chips = Array.from(
      dayColRefs.current[dayIdx]?.querySelectorAll<HTMLElement>(
        '[data-piece-start] > button[aria-haspopup]',
      ) ?? [],
    ).sort((a, b) => startOf(a) - startOf(b))
    let target: HTMLElement | undefined =
      chips.find((chip) => startOf(chip) >= Date.parse(start)) ??
      chips[chips.length - 1] ??
      dayHeaderRefs.current[dayIdx] ??
      undefined
    if (target === undefined) {
      target = grid
      // Focusable only while it holds focus, so a click in the grid never focuses it.
      grid.tabIndex = -1
      grid.addEventListener('blur', () => grid.removeAttribute('tabindex'), { once: true })
    }
    target.focus({ preventScroll: onScreen(target) })
  })

  function handleEventDelete(event: CalendarEvent): void {
    deletedHistoryRef.current = [...deletedHistoryRef.current, event]
    setLocalEvents((prev) => prev.filter((e) => e.id !== event.id))
    onEventDelete?.(event)
  }

  function handleEventMove(event: CalendarEvent): void {
    setLocalEvents((prev) => prev.map((e) => (e.id === event.id ? event : e)))
    onEventMove?.(event)
  }

  function handleEventResize(event: CalendarEvent): void {
    setLocalEvents((prev) => prev.map((e) => (e.id === event.id ? event : e)))
    onEventResize?.(event)
  }

  const selectionEnabled =
    selectedEventIds !== undefined ||
    defaultSelectedEventIds !== undefined ||
    onSelectedEventIdsChange !== undefined ||
    selectionToolbar !== undefined
  // Fixed ids with no listener are a highlight: a tap that toggled would do nothing at all.
  const canChangeSelection =
    selectedEventIds === undefined || onSelectedEventIdsChange !== undefined
  const selection = useEventSelection({
    selectedIds: selectedEventIds,
    defaultSelectedIds: defaultSelectedEventIds,
    onChange: onSelectedEventIdsChange,
  })
  const { ids: selectedIds, clear: clearSelection, toggle: toggleSelection } = selection
  const selectedEvents = selectedIds
    .map((id) => localEvents.find((e) => e.id === id))
    .filter((e): e is CalendarEvent => e !== undefined)

  function shiftEvent(event: CalendarEvent, days: number, minutes: number): CalendarEvent {
    return {
      ...event,
      start: shiftWallClock(event.start, days, minutes, event.allDay === true),
      end: shiftWallClock(event.end, days, minutes, event.allDay === true),
    }
  }

  // Run `apply` once the locked-change gate lets the action touch `event`.
  function gateOne(
    action: LockedChangeContext['action'],
    event: CalendarEvent,
    apply: () => void,
  ): void {
    gateLockedChange(confirmLockedChange, action, [event], (allowed) => {
      if (allowed.length > 0) apply()
    })
  }

  // A chip's own popover edit / delete: ungated without `confirmLockedChange`, as before.
  function gateChip(action: 'edit' | 'delete', baseId: string, apply: () => void): void {
    if (confirmLockedChange === undefined) apply()
    else
      gateOne(
        action,
        localEvents.find((e) => e.id === baseId)!,
        apply,
      )
  }

  // What a drawn piece acts on: whether it is a continuation or a series instance, and the id of
  // the consumer event it was drawn for (#460).
  function pieceSource(evt: CalendarEvent): PieceSource {
    return pieceSources.get(evt)!
  }

  // A drawn piece's key (#466), for every list that renders pieces.
  function keyOf(evt: CalendarEvent): string {
    return pieceSource(evt).key
  }

  // Another pointer's long press must not select, and shift the grid, under a drag still held.
  function handleSelectToggle(id: string): void {
    if (!blockedRef.current) toggleSelection(id)
  }

  // The chip props a grid chip and a listed hidden chip (#371) share: selection, and the popover's
  // actions, on a recurrence instance's base event and never on an overnight continuation.
  function chipActions(evt: CalendarEvent): ListedChipProps {
    const { isOverflow, isRecur, originalId } = pieceSource(evt)
    return {
      use24h,
      selected: selection.isSelected(originalId),
      onSelectToggle: selectionEnabled ? () => handleSelectToggle(originalId) : undefined,
      // By event, not by id: a deleted event's id can outlive it in `selectedIds`.
      tapToSelect: selectedEvents.length > 0 && canChangeSelection,
      onClick:
        onEventClick === undefined
          ? undefined
          : (piece) => {
              const { whole } = pieceSource(piece)
              const source = localEvents.find((e) => e.id === originalId)!
              onEventClick(piece, {
                source,
                occurrence: whole,
                isOverflow,
                isRecurrence: whole !== source,
              })
            },
      onEdit:
        isOverflow || onEventEdit === undefined
          ? undefined
          : (editedEvent) =>
              gateChip('edit', originalId, () => {
                if (!isRecur) {
                  handleEventEdit(editedEvent)
                  return
                }
                // The chip's handleSave emits real toISOString() instants, so the
                // edited instance's intended wall-clock time must be read via
                // Date getters (never `.substring(10)`, which is the instant's
                // UTC-written clock, not the viewer's local one) and anchored to
                // the ORIGINAL event's local calendar day (via Date getters, not
                // `.substring(0, 10)` on its own possibly offset-bearing ISO).
                const original = localEvents.find((e) => e.id === originalId)!
                const origAnchor = new Date(original.start)
                const editedStart = new Date(editedEvent.start)
                const editedEnd = new Date(editedEvent.end)
                const endDayOffset = localDayDiff(editedStart, editedEnd)
                handleEventEdit({
                  ...editedEvent,
                  id: originalId,
                  start: new Date(
                    origAnchor.getFullYear(),
                    origAnchor.getMonth(),
                    origAnchor.getDate(),
                    editedStart.getHours(),
                    editedStart.getMinutes(),
                  ).toISOString(),
                  end: new Date(
                    origAnchor.getFullYear(),
                    origAnchor.getMonth(),
                    origAnchor.getDate() + endDayOffset,
                    editedEnd.getHours(),
                    editedEnd.getMinutes(),
                  ).toISOString(),
                })
              }),
      onDelete:
        isOverflow || onEventDelete === undefined
          ? undefined
          : (deletedEvent) =>
              gateChip('delete', originalId, () => {
                noteDeleted(deletedEvent)
                if (!isRecur) {
                  handleEventDelete(deletedEvent)
                  return
                }
                handleEventDelete(localEvents.find((e) => e.id === originalId)!)
              }),
      onToggleComplete:
        isOverflow || onEventToggleComplete === undefined
          ? undefined
          : (toggledEvent) => {
              if (!isRecur) {
                handleEventToggleComplete(toggledEvent)
                return
              }
              handleEventToggleComplete(localEvents.find((e) => e.id === originalId)!)
            },
      lockLabel,
      unlockLabel,
      lockedLabel,
      onToggleLock:
        isOverflow || onEventToggleLock === undefined
          ? undefined
          : (toggledEvent) => {
              if (!isRecur) {
                handleEventToggleLock(toggledEvent)
                return
              }
              handleEventToggleLock(localEvents.find((e) => e.id === originalId)!)
            },
      onEditActivity:
        isOverflow || onEventEditActivity === undefined
          ? undefined
          : (editActivityEvent) => {
              if (!isRecur) {
                onEventEditActivity(editActivityEvent)
                return
              }
              onEventEditActivity(localEvents.find((e) => e.id === originalId)!)
            },
      onDuplicate:
        isOverflow || onEventDuplicate === undefined
          ? undefined
          : (duplicateEvent) => {
              if (!isRecur) {
                onEventDuplicate(duplicateEvent)
                return
              }
              onEventDuplicate(localEvents.find((e) => e.id === originalId)!)
            },
      renderPopover: isRecur || isOverflow ? undefined : renderEventPopover,
    }
  }

  const selectionCtx: EventSelectionContext = {
    selectedEvents,
    clear: clearSelection,
    moveByDays: (n) => {
      gateLockedChange(confirmLockedChange, 'move', selectedEvents, (allowed) => {
        for (const e of allowed) handleEventMove(shiftEvent(e, n, 0))
      })
    },
    deleteSelected: () => {
      gateLockedChange(confirmLockedChange, 'delete', selectedEvents, (allowed) => {
        const earliest = [...allowed].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0]
        if (earliest !== undefined) noteDeleted(earliest)
        for (const e of allowed) handleEventDelete(e)
        clearSelection()
      })
    },
    editSelected: (patch) => {
      gateLockedChange(confirmLockedChange, 'edit', selectedEvents, (allowed) => {
        for (const e of allowed) handleEventEdit(patchEvent(e, patch))
      })
    },
  }

  React.useEffect(() => {
    function onKey(e: KeyboardEvent): void {
      if (e.key === 'Escape') {
        // Escape that closed a popover or dialog elsewhere is already handled.
        if (e.defaultPrevented || !escapeInScope(rootRef.current, e.target)) return
        dragActions.reset()
        if (selectedIds.length > 0) clearSelection()
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        // Undo in a field elsewhere on the page is that field's own.
        if (!escapeInScope(rootRef.current, e.target)) return
        const history = deletedHistoryRef.current
        if (history.length > 0) {
          const last = history[history.length - 1]
          deletedHistoryRef.current = history.slice(0, -1)
          setLocalEvents((prev) => [...prev, last])
          onEventRestore?.(last)
          e.preventDefault()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dragActions, onEventRestore, clearSelection, selectedIds.length])

  const resolvedDayWindows =
    dayWindows !== undefined && dayWindows.length === DAYS_PER_WEEK ? dayWindows : undefined

  React.useEffect(() => {
    if (dayWindows !== undefined && dayWindows.length !== DAYS_PER_WEEK && !isProductionEnv()) {
      console.warn(
        `WeekCalendarView: \`dayWindows\` must have exactly ${DAYS_PER_WEEK} entries (Sun-first); received ${dayWindows.length}. Falling back to non-windowed behavior.`,
      )
    }
  }, [dayWindows])

  const unionWindow = React.useMemo<DayWindow | undefined>(() => {
    if (resolvedDayWindows === undefined) return undefined
    return {
      wake: Math.min(...resolvedDayWindows.map((w) => w.wake)),
      sleep: Math.max(...resolvedDayWindows.map((w) => w.sleep)),
    }
  }, [resolvedDayWindows])

  const windowStart = sleepEnabled
    ? DAY_START_HOUR
    : unionWindow !== undefined
      ? Math.floor(unionWindow.wake)
      : hourStart
  const windowCount = sleepEnabled
    ? HOURS_PER_DAY
    : unionWindow !== undefined
      ? Math.ceil(unionWindow.sleep) - Math.floor(unionWindow.wake)
      : hourCount
  // Whatever its source, the window never runs past midnight (#354): past slot 95 a move or
  // resize has no valid time.
  const baseHourStart = Math.min(windowStart, HOURS_PER_DAY - 1)
  const baseHourCount = Math.min(windowCount, HOURS_PER_DAY - baseHourStart)
  // A fixed window clips what the grid draws (#338); otherwise the whole day can be drawn.
  const layoutWindow = React.useMemo<MinuteWindow | undefined>(
    () =>
      fixedWindow
        ? {
            start: baseHourStart * MINUTES_PER_HOUR,
            end: (baseHourStart + baseHourCount) * MINUTES_PER_HOUR,
          }
        : undefined,
    [fixedWindow, baseHourStart, baseHourCount],
  )
  // Each column's title-fit (#362), strip-floor (#423) and summary (#430) shares, measured before
  // paint and again on every resize. Until a column has a width (SSR, a hidden calendar) all are 0.
  const [columnFloors, setColumnFloors] = React.useState<readonly ColumnFloors[]>([])
  // The floors last set, compared before setting: a state updater from a layout effect still costs
  // a render to bail out, and the re-measure below runs on every event change.
  const columnFloorsRef = React.useRef<readonly ColumnFloors[]>([])
  // The emoji claim applies on days with an emoji-first title. A ref lets the observer below stay
  // connected across edits instead of being rebuilt with them (#374); it is written in a layout
  // effect declared before the observer's, so every measure in a commit reads that commit's key.
  const emojiKey = days
    .map((day) =>
      timedEvents.some(
        (e) => isSameDay(new Date(e.start), day) && EMOJI_FIRST.test(e.title.trimStart()),
      )
        ? '1'
        : '0',
    )
    .join('')
  const emojiKeyRef = React.useRef(emojiKey)
  useIsomorphicLayoutEffect(() => {
    emojiKeyRef.current = emojiKey
  }, [emojiKey])
  const measureRef = React.useRef<(() => void) | null>(null)
  useIsomorphicLayoutEffect(() => {
    const columns = dayColRefs.current
    // Each column's last observed content width (#476).
    const observed = new Map<Element, number>()
    const measure = (): void => {
      const emojiDays = Array.from(emojiKeyRef.current, (c) => c === '1')
      const next = columnFloorShares(columns, emojiDays, observed)
      // An unchanged measure sets nothing, so the layouts below aren't redone.
      const prev = columnFloorsRef.current
      if (next.every((f, i) => sameFloors(f, prev[i] ?? UNMEASURED))) return
      columnFloorsRef.current = next
      setColumnFloors(next)
    }
    measureRef.current = measure
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) observed.set(entry.target, entry.contentRect.width)
      measure()
    })
    for (const column of columns.slice(0, dayCount)) observer.observe(column!)
    return () => observer.disconnect()
  }, [dayCount, days])
  // Any event or drawn-window change re-measures through the same observer: an edit can add or
  // drop an emoji title, and a day's first chip can arrive after mount or come into a fixed window,
  // and the floor reads its font (#374 review). An unchanged measure costs one DOM read.
  useIsomorphicLayoutEffect(() => measureRef.current!(), [timedEvents, layoutWindow])
  // One overlap layout per day, redone only when the timed events, the days or the column widths
  // change: hover, drag and selection re-render the grid far more often (#268). A whole-day
  // piece is a strip on the column's left beside the day's other events (#381, #425).
  const dayLayouts = React.useMemo(
    () =>
      days.map((day, i) =>
        layoutDayColumn(
          timedEvents.filter((e) => isSameDay(new Date(e.start), day)),
          coversWholeDay,
          layoutWindow,
          columnFloors[i]?.title,
          columnFloors[i]?.strip,
          columnFloors[i]?.summary,
        ),
      ),
    [days, timedEvents, layoutWindow, columnFloors],
  )
  // Each day's events a fixed window leaves undrawn, reached through the edge markers (#371).
  const dayHeaderRefs = React.useRef<(HTMLButtonElement | null)[]>([])
  const focusDayHeader = (dayIndex: number): void => dayHeaderRefs.current[dayIndex]?.focus()
  const hiddenByDay = React.useMemo(
    () =>
      layoutWindow &&
      days.map((day) =>
        hiddenOutsideWindow(
          timedEvents.filter((e) => isSameDay(new Date(e.start), day)),
          layoutWindow,
        ),
      ),
    [days, timedEvents, layoutWindow],
  )
  // `SleepZoneRow side="after"` renders below the grid, inside the scroll frame (#436).
  const afterRowShown = hiddenByDay?.some((h) => h.after.length > 0) === true
  const hiddenSides = asleepSides(baseHourStart, baseHourStart + baseHourCount, {
    dayWindows: resolvedDayWindows !== undefined,
    sleepStart,
    sleepEnd,
  })
  // Every timed event on the shown days fits, so none is clamped to an edge or drawn off the grid.
  // A whole-day piece covers its whole day, so it never grows the window (#424): it is drawn cut
  // to the window instead, below.
  const effectiveWindow = React.useMemo(
    () =>
      fixedWindow
        ? { hourStart: baseHourStart, hourCount: baseHourCount }
        : extendHourWindow(
            { hourStart: baseHourStart, hourCount: baseHourCount },
            dayLayouts.flatMap((slots) =>
              slots.map((slot) => slot.event).filter((e) => !coversWholeDay(e)),
            ),
          ),
    [fixedWindow, baseHourStart, baseHourCount, dayLayouts],
  )
  const { hourStart: effectiveHourStart, hourCount: effectiveHourCount } = effectiveWindow
  // The window a whole-day piece is cut to: the grid's, fixed or grown (#424).
  const continuationWindow = React.useMemo<MinuteWindow>(
    () => ({
      start: effectiveWindow.hourStart * MINUTES_PER_HOUR,
      end: (effectiveWindow.hourStart + effectiveWindow.hourCount) * MINUTES_PER_HOUR,
    }),
    [effectiveWindow],
  )

  function pointerToSlot(clientY: number): number {
    const rect = gridRef.current!.getBoundingClientRect()
    const relY = clientY - rect.top
    const slotHeight = hourHeight / SLOTS_PER_HOUR
    const raw = Math.floor(relY / slotHeight) + effectiveHourStart * SLOTS_PER_HOUR
    return Math.max(
      effectiveHourStart * SLOTS_PER_HOUR,
      Math.min((effectiveHourStart + effectiveHourCount) * SLOTS_PER_HOUR - 1, raw),
    )
  }

  function getPointerDayIdx(clientX: number): number {
    for (let i = 0; i < dayColRefs.current.length; i++) {
      const rect = dayColRefs.current[i]?.getBoundingClientRect()
      if (rect && clientX >= rect.left && clientX < rect.right) return i
    }
    return 0
  }

  function handleGridPointerMove(e: React.PointerEvent): void {
    if (shrunk !== null && dragMode.type === 'idle') {
      // Against the column's live position: the grid may have scrolled since the hover.
      const column = dayColRefs.current[shrunk.dayIdx]?.getBoundingClientRect()
      if (column === undefined) {
        // The column unmounted while shrunk (fewer days): nothing to hit-test, restore.
        setShrunk(null)
      } else {
        const left = column.left + shrunk.left
        const top = column.top + shrunk.top
        if (
          e.clientX < left ||
          e.clientX > left + shrunk.width ||
          e.clientY < top ||
          e.clientY > top + shrunk.height
        ) {
          setShrunk(null)
        }
      }
    }
    if (isIgnoredPointer(e.pointerId)) return
    const cellPress = cellPressRef.current
    if (
      cellPress !== null &&
      cellPress.pointerId === e.pointerId &&
      Math.hypot(e.clientX - cellPress.x, e.clientY - cellPress.y) > TOUCH_HOLD_SLOP_PX
    ) {
      cellPress.moved = true
    }
    const touchPending = touchHoldRef.current
    if (
      touchPending !== null &&
      touchPending.pointerId === e.pointerId &&
      Math.hypot(e.clientX - touchPending.x, e.clientY - touchPending.y) > TOUCH_HOLD_SLOP_PX
    ) {
      cancelTouchHold()
    }
    const pending = pendingDragRef.current
    if (pending !== null) {
      const dx = e.clientX - pending.originX
      const dy = e.clientY - pending.originY
      if (Math.hypot(dx, dy) < pending.minPx) return
      pendingDragRef.current = null
      pending.engage()
    } else if (dragMode.type === 'idle') {
      return
    }
    const slot = pointerToSlot(e.clientY)
    const dayIdx = getPointerDayIdx(e.clientX)
    dragActions.updateSlot(dayIdx, slot, e.shiftKey)
  }

  function handleGridPointerUp(e: React.PointerEvent): void {
    if (isIgnoredPointer(e.pointerId)) return
    setShrunk(null)
    const hold = touchHoldRef.current
    cancelTouchHold()
    touchArmedRef.current = false
    // Only now: clearing at the press would pull the toolbar, and the grid, from under the drag.
    const cellPress = cellPressRef.current
    cellPressRef.current = null
    if (
      cellPress !== null &&
      cellPress.pointerId === e.pointerId &&
      (dragMode.type === 'creating' || !cellPress.touch || !cellPress.moved)
    ) {
      // The grid moves up as the toolbar goes: a tap's click must not land on whatever follows.
      if (selectionToolbar !== undefined && selectedIds.length > 0) {
        setTimeout(armClickGuard(e.currentTarget.ownerDocument), CLICK_GUARD_EXPIRY_MS)
      }
      clearSelection()
    }
    if (hold !== null && hold.pointerId === e.pointerId) hold.tap?.()
    if (pendingDragRef.current !== null) {
      // Released without crossing the slop threshold → treat as a click, not a
      // move; the native click then opens the chip's popover. A touch hold has
      // already engaged the drag to show its ghost: drop it.
      pendingDragRef.current = null
      dragActions.reset()
      return
    }
    if (dragMode.type === 'creating') {
      const startSlot = Math.min(dragMode.startSlot, dragMode.currentSlot)
      const endSlot = Math.max(dragMode.startSlot, dragMode.currentSlot) + 1
      // Plain drag = one day; Shift at release keeps the days the drag crossed.
      const endDayIdx = e.shiftKey ? dragMode.currentDayIdx : dragMode.startDayIdx
      const minDayIdx = Math.min(dragMode.startDayIdx, endDayIdx)
      // Sleep hours are shading only (#336): a create starting there opens like anywhere else.
      openPendingCreate({
        startDayIdx: minDayIdx,
        currentDayIdx: Math.max(dragMode.startDayIdx, endDayIdx),
        date: formatDateISO(days[minDayIdx]),
        startSlot,
        endSlot,
      })
    } else if (dragMode.type === 'moving') {
      const slotStart = movedStartSlot(dragMode.currentSlot, dragMode.slotOffset)
      const durationMs =
        new Date(dragMode.event.end).getTime() - new Date(dragMode.event.start).getTime()
      // dragMode.event is the ORIGINAL event (arbitrary consumer-supplied ISO) for a
      // recurrence drag — its local calendar day must come from parsed-Date getters, never
      // the ISO's own written date, which reflects the string's embedded offset (or UTC for
      // "Z"), not the viewer's local day.
      const dateStr = dragMode.isRecurDrag
        ? formatDateISO(new Date(dragMode.event.start))
        : formatDateISO(days[dragMode.dayIdx])
      const newStart = new Date(slotToTime(slotStart, dateStr))
      const dragged = dragMode.event
      const from = new Date(dragged.start)
      newStart.setMinutes(newStart.getMinutes() + minutesKept(dragged, slotStart))
      const newEnd = new Date(newStart.getTime() + durationMs)
      // Group drag: the rest of the selection follows the dragged event's delta.
      const group =
        selectedIds.length > 1 && selectedIds.includes(dragged.id)
          ? selectedEvents.filter((e) => e.id !== dragged.id)
          : []
      // Stored times are real instants (see CLAUDE.md "Time semantics"), single move or group.
      const moved: CalendarEvent = {
        ...dragged,
        start: newStart.toISOString(),
        end: newEnd.toISOString(),
      }
      const dayDelta = localDayDiff(from, newStart)
      const minuteDelta = minutesOfDay(newStart) - minutesOfDay(from)
      gateLockedChange(confirmLockedChange, 'move', [dragged, ...group], (allowed) => {
        for (const e of allowed) {
          handleEventMove(e === dragged ? moved : shiftEvent(e, dayDelta, minuteDelta))
        }
      })
    } else if (dragMode.type === 'resizing-end') {
      const end = resizedEnd(dragMode, days)
      // A resize that ends where it began is not a change: no callback, no locked prompt (#392).
      // Compared as instants: the stored edge may be written in any offset.
      if (!sameInstant(end, dragMode.event.end)) {
        gateOne('edit', dragMode.event, () => handleEventResize({ ...dragMode.event, end }))
      }
    } else if (dragMode.type === 'resizing-start') {
      const start = resizedStart(dragMode, days)
      if (!sameInstant(start, dragMode.event.start)) {
        gateOne('edit', dragMode.event, () => handleEventResize({ ...dragMode.event, start }))
      }
    } else if (dragMode.type === 'recurrence-select') {
      const dragMin = Math.min(dragMode.startDayIdx, dragMode.currentDayIdx)
      const dragMax = Math.max(dragMode.startDayIdx, dragMode.currentDayIdx)
      const origDateStr = formatDateISO(new Date(dragMode.event.start))
      const origDayIdx = days.findIndex((d) => formatDateISO(d) === origDateStr)
      const effectiveMin = origDayIdx !== -1 ? Math.min(dragMin, origDayIdx) : dragMin
      const effectiveMax = origDayIdx !== -1 ? Math.max(dragMax, origDayIdx) : dragMax
      const draggedDays = Array.from(
        { length: effectiveMax - effectiveMin + 1 },
        (_, i) => SHORT_DAY_NAMES[days[effectiveMin + i].getDay()],
      )
      const existing = dragMode.event.recurrenceDays ?? []
      const recurrenceDays = [...new Set([...existing, ...draggedDays])]
      const edited: CalendarEvent = {
        ...dragMode.event,
        recurrenceDays,
        recurrenceFrequency: dragMode.event.recurrenceFrequency ?? 'weekly',
      }
      gateOne('edit', dragMode.event, () => handleEventEdit(edited))
    }
    dragActions.reset()
  }

  // One span per render for every column's resize ghost.
  const resizeGhost =
    dragMode.type === 'resizing-end' || dragMode.type === 'resizing-start'
      ? { drag: dragMode, ...resizeGhostSpan(dragMode, days) }
      : null

  return (
    <div
      ref={rootRef}
      className={cn(
        'flex flex-col overflow-auto rounded-md border bg-card text-card-foreground',
        className,
      )}
      role="region"
      aria-label={regionLabel(dayCount)}
      onPointerUp={swipeActive ? handleSwipeEnd : undefined}
      onPointerCancel={handleTouchCancel}
      onKeyDownCapture={() => {
        pointerInputRef.current = false
      }}
      onPointerDownCapture={handleRootPointerDown}
    >
      {!hideNav && (
        <CalendarNavBar
          currentDate={navDate}
          onDateChange={handleDateChange}
          stepDays={dayCount}
          weekAlign={weekAlign}
        />
      )}

      {selectionToolbar !== undefined && selectedIds.length > 0 && (
        <div
          role="toolbar"
          aria-label="Selected events"
          className="flex flex-wrap items-center gap-2 border-b px-2 py-1.5"
        >
          {/* eslint-disable-next-line react-hooks/refs -- false positive: ctx closures touch deletedHistoryRef only when a toolbar handler calls them, never during render */}
          {selectionToolbar(selectionCtx)}
        </div>
      )}

      {/* Day headers */}
      <div
        className="grid border-b"
        style={{ gridTemplateColumns, touchAction: swipeActive ? 'pan-y' : undefined }}
        onPointerDown={swipeActive ? startSwipe : undefined}
      >
        <div className="border-r" aria-hidden />
        {days.map((day, i) => {
          const dayIsToday = isSameDay(day, today)
          const isExpanded = expandedDayIndex === i
          const isRecurrenceTarget =
            dragMode.type === 'recurrence-select' &&
            i >= Math.min(dragMode.startDayIdx, dragMode.currentDayIdx) &&
            i <= Math.max(dragMode.startDayIdx, dragMode.currentDayIdx)
          return (
            <button
              key={i}
              ref={(el) => {
                dayHeaderRefs.current[i] = el
              }}
              type="button"
              aria-pressed={isExpanded}
              aria-current={dayIsToday ? 'date' : undefined}
              className={cn(
                'min-w-0 overflow-hidden [container-type:inline-size] border-r py-2 text-center text-xs font-medium last:border-r-0',
                // #457: light --item-hover is 1.05:1 on the card, so light takes the --border
                // step; an expanded or recurrence-target fill replaces it in both themes.
                dayIsToday && !isExpanded && !isRecurrenceTarget && 'bg-border dark:bg-item-hover',
                isExpanded && 'bg-primary/10 ring-1 ring-inset ring-primary/20',
                isRecurrenceTarget && 'bg-primary/10 ring-1 ring-inset ring-primary/30',
              )}
              onClick={() => {
                setExpandedDayIndex((prev) => (prev === i ? null : i))
                setPendingEcho(null)
              }}
            >
              <div
                data-short={SHORT_DAY_LABELS[day.getDay()]}
                className="[@container(min-width:1.75em)_and_(max-width:2.4em)]:before:content-[attr(data-short)_/_'']"
              >
                <span className="[@container(max-width:2.4em)]:sr-only">
                  {SHORT_DAY_NAMES[day.getDay()]}
                </span>
              </div>{' '}
              <div
                className={cn(
                  'text-muted-foreground',
                  // --muted-foreground is not AA on the light --border step.
                  dayIsToday && 'text-foreground dark:text-muted-foreground',
                  // Forced colours drop the fill above; an underline leaves the focus outline be.
                  dayIsToday &&
                    'forced-colors:underline forced-colors:decoration-2 forced-colors:underline-offset-4',
                )}
              >
                {day.getDate()}
              </div>
            </button>
          )
        })}
      </div>

      {/* All-day row */}
      {allDayEvents.length > 0 && (
        <AllDayRow
          days={days}
          events={allDayEvents}
          gridTemplateColumns={gridTemplateColumns}
          pieceKey={keyOf}
          onPieceClick={
            onEventClick === undefined ? undefined : (piece) => chipActions(piece).onClick!(piece)
          }
          lockedLabel={lockedLabel}
        />
      )}

      {hiddenByDay && (
        <SleepZoneRow
          side="before"
          days={days}
          hidden={hiddenByDay}
          edge={formatHour(effectiveHourStart, use24h)}
          asleep={hiddenSides.before}
          gridTemplateColumns={gridTemplateColumns}
          chipActions={chipActions}
          pieceKey={keyOf}
          focusDay={focusDayHeader}
        />
      )}

      {/* Hour grid */}
      <div
        ref={gridRef}
        className={cn('relative grid', dragMode.type !== 'idle' && 'select-none cursor-grabbing')}
        style={{ gridTemplateColumns }}
        onPointerDownCapture={(e) => {
          pressYRef.current = e.clientY
          pressPointerRef.current = { pointerId: e.pointerId, type: e.pointerType, x: e.clientX }
        }}
        onPointerMove={handleGridPointerMove}
        onPointerUp={handleGridPointerUp}
        onPointerLeave={edgeHoverEnabled ? () => setShrunk(null) : undefined}
      >
        <div className="relative flex flex-col">
          {todayInWeek && (
            <TimeGutterLabel
              hourStart={effectiveHourStart}
              hourCount={effectiveHourCount}
              use24h={use24h}
            />
          )}
          {Array.from({ length: effectiveHourCount }, (_, i) => (
            <div
              key={i}
              className="flex items-start justify-end border-b border-r pr-1 text-[10px] text-muted-foreground"
              style={{ height: hourHeight }}
              aria-hidden
            >
              {formatHour(effectiveHourStart + i, use24h)}
            </div>
          ))}
        </div>

        {days.map((day, dayIdx) => {
          const dayIsToday = isSameDay(day, today)
          // From four whole-day pieces on, or two whose strip floors pass half the column (#465),
          // one summary strip lists them (#430); the rest draw as chips. A whole-day piece is a
          // middle day, a first day from 00:00, or a 0-24 event (#425).
          const strips = dayLayouts[dayIdx]!.filter((slot) => coversWholeDay(slot.event))
          const summarized = summarizesContinuations(strips.length, columnFloors[dayIdx]?.strip)
          const positioned = summarized
            ? dayLayouts[dayIdx]!.filter((slot) => !coversWholeDay(slot.event))
            : dayLayouts[dayIdx]!
          // Every whole-day piece runs from midnight to the day's end or past it, so each is drawn
          // as the whole window and the first's span is each one's.
          const summarySpan =
            summarized &&
            drawnSpan(
              new Date(strips[0]!.event.start),
              new Date(strips[0]!.event.end),
              continuationWindow,
            )!
          return (
            <div
              key={dayIdx}
              ref={(el: HTMLDivElement | null) => {
                dayColRefs.current[dayIdx] = el
              }}
              className="relative border-r last:border-r-0"
            >
              {onEventCreate !== undefined && (
                <button
                  ref={(el) => {
                    createButtonRefs.current[dayIdx] = el
                  }}
                  type="button"
                  aria-label={`New event on ${day.toLocaleDateString('en-US', SPOKEN_DAY_NAME)}`}
                  tabIndex={dayIdx === createTabDay ? 0 : -1}
                  // Unseen and click-through until keyboard focus; absolute, so nothing shifts.
                  className={cn(
                    'pointer-events-none absolute inset-x-0.5 top-0.5 z-20 truncate rounded border bg-background px-1 py-1 text-[11px] font-medium text-foreground opacity-0 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring',
                    FOCUS_OUTLINE,
                  )}
                  onFocus={() => setCreateDay(dayIdx)}
                  onKeyDown={(e) => handleCreateKeyDown(e, dayIdx)}
                  onClick={(e) => openKeyboardCreate(dayIdx, e.currentTarget)}
                >
                  New event
                </button>
              )}
              {Array.from({ length: effectiveHourCount }, (_, i) => (
                <div
                  key={i}
                  data-drag-cell="true"
                  className={cn(
                    'border-b',
                    onEventCreate !== undefined && dragMode.type === 'idle' && 'cursor-crosshair',
                  )}
                  style={{ height: hourHeight, touchAction: cellTouchAction }}
                  onPointerDown={
                    onEventCreate !== undefined || swipeActive || selectionEnabled
                      ? (e) => handleCellPointerDown(e, dayIdx, i)
                      : undefined
                  }
                />
              ))}
              {/* Before the time line and chips, so both paint over the shading. */}
              {resolvedDayWindows !== undefined ? (
                <SleepBand
                  awakeWindow={resolvedDayWindows[day.getDay()]}
                  hourStart={effectiveHourStart}
                  hourCount={effectiveHourCount}
                  hourHeight={hourHeight}
                />
              ) : (
                sleepStart !== undefined &&
                sleepEnd !== undefined && (
                  <SleepBand
                    sleepStart={sleepStart}
                    sleepEnd={sleepEnd}
                    hourStart={effectiveHourStart}
                    hourCount={effectiveHourCount}
                    hourHeight={hourHeight}
                  />
                )
              )}
              {dayIsToday && (
                <TimeIndicator hourStart={effectiveHourStart} hourCount={effectiveHourCount} />
              )}
              {/* Chips in their own stacking context (#268): their overlap z-indexes order them
                  among themselves but never paint over the ghosts or time line. It takes no pointer
                  events, so a press between chips still reaches the hour cells under it; each chip
                  opts back in. */}
              <div
                data-chip-layer=""
                className="pointer-events-none absolute inset-0 isolate"
                style={{ touchAction: swipeActive ? 'pan-y' : undefined }}
                // A swipe may start on an event. The DOM check skips a chip's portalled popover.
                onPointerDown={(e) => {
                  if (e.currentTarget.contains(e.target as Node)) startSwipe(e)
                }}
              >
                {summarySpan && (
                  <ContinuationSummary
                    day={day}
                    events={continuationListOrder(
                      strips.map((slot) => slot.event),
                      pieceSources,
                    )}
                    style={getEventStyle(
                      strips[0]!,
                      effectiveHourStart,
                      effectiveHourCount,
                      summarySpan,
                    )}
                    cutStart={summarySpan.cutStart}
                    cutEnd={summarySpan.cutEnd}
                    atFrameEnd={!afterRowShown}
                    chipActions={chipActions}
                    pieceKey={keyOf}
                    focusDay={() => focusDayHeader(dayIdx)}
                    continuationOf={(piece) => continuationOf(piece, pieceSources)}
                  />
                )}
                {positioned.map((slot) => {
                  const evt = slot.event
                  const { isOverflow, isRecur, originalId, key } = pieceSource(evt)
                  // Drawn as `buildOverlapLayout` laid it out, so never null: layout left those out.
                  // A whole-day piece is cut to the grid's window (#424), as a fixed one cuts.
                  const drawn = drawnSpan(
                    new Date(evt.start),
                    new Date(evt.end),
                    coversWholeDay(evt) ? continuationWindow : layoutWindow,
                  )!
                  const widthRatio =
                    edgeHoverEnabled && shrunk?.key === key ? HOVER_SHRINK_RATIO : 1
                  const evtStyle = getEventStyle(
                    slot,
                    effectiveHourStart,
                    effectiveHourCount,
                    drawn,
                    widthRatio,
                  )
                  const selected = selection.isSelected(originalId)
                  const ringCutRight =
                    selected &&
                    dayIdx === days.length - 1 &&
                    slot.left + slot.width * widthRatio >= 1 - COLUMN_EDGE_EPSILON
                  // Only where the grid is the frame's last content: an after-row below it
                  // leaves room for the ring's own bottom side.
                  const ringCutBottom =
                    selected && !afterRowShown && drawn.end >= continuationWindow.end
                  const chip = (
                    <CalendarEventChip
                      key={key}
                      event={evt}
                      style={evtStyle}
                      className={cn(
                        // An inline-size container, so the chip's cluster hides where the chip
                        // is too narrow for it (#268). Safe here: every chip has a calc() width.
                        'pointer-events-auto [container-type:inline-size]',
                        // A chip drawn over another event gets a 1px edge in the page
                        // background (#287), so it stays its own event on a same-colour host.
                        // An outline: no box change, and the selected ring (a box-shadow) and
                        // the trigger's focus ring still draw. Not in forced colours, where the
                        // chip draws its own 1px edge (#426): beside it, this one made the rest
                        // edge as heavy as the 2px focus outline.
                        slot.overlays && 'outline-1 outline-background forced-colors:outline-0',
                        // Only the chip the pointer shrank, so another chip's re-layout snaps (#263).
                        edgeHoverEnabled &&
                          animated?.key === key &&
                          animated.layouts === dayLayouts &&
                          'motion-safe:transition-[width] motion-safe:duration-150',
                        // An edge cut by a fixed window (#338) or, on a whole-day piece, by the
                        // grid's window (#424) is square, with no resize strip.
                        drawn.cutStart && 'rounded-t-none [&_[data-resize=start]]:hidden',
                        drawn.cutEnd && 'rounded-b-none [&_[data-resize=end]]:hidden',
                        selectedEdgeCls(ringCutRight, ringCutBottom),
                      )}
                      onEdgeHover={
                        // A strip already leaves three quarters of the column free (#381).
                        edgeHoverEnabled && !coversWholeDay(evt)
                          ? (rect) => {
                              // A repeat enter keeps the first (unshrunk) rect: the shrunk chip's own box is smaller.
                              if (
                                dragMode.type === 'idle' &&
                                pendingDragRef.current === null &&
                                shrunk?.key !== key
                              ) {
                                setShrunk({
                                  key,
                                  dayIdx,
                                  ...layoutBox(dayColRefs.current[dayIdx]!, slot, rect),
                                })
                                setAnimated({ key, layouts: dayLayouts })
                              }
                            }
                          : undefined
                      }
                      expanded={dayIdx === expandedDayIndex}
                      {...chipActions(evt)}
                      allowLockedDrag={confirmLockedChange !== undefined}
                      grabCursor={onEventMove !== undefined}
                      onMoveStart={
                        // Shift+drag recurrence-select runs through onEventEdit, so either handler arms it.
                        isOverflow || (onEventMove === undefined && onEventEdit === undefined)
                          ? undefined
                          : (ev, clientY, clientX, shiftKey) => {
                              const { pointerId, type } = pressPointerRef.current
                              if (isIgnoredPointer(pointerId)) return
                              gestureRef.current = { pointerId, type }
                              setShrunk(null)
                              if (shiftKey && onEventEdit !== undefined) {
                                const source = isRecur
                                  ? localEvents.find((e) => e.id === originalId)!
                                  : ev
                                dragActions.startRecurrenceSelect(source, dayIdx)
                              } else if (onEventMove !== undefined) {
                                const baseEvent = isRecur
                                  ? localEvents.find((e) => e.id === originalId)!
                                  : ev
                                const pressSlot = pointerToSlot(clientY)
                                const slotOffset = Math.max(0, pressSlot - timeToSlot(ev.start))
                                // Arm the move but defer engagement until the pointer
                                // crosses DRAG_SLOP_PX, so a stationary press stays a
                                // click that opens the popover.
                                const touch = type === 'touch'
                                const drag: PendingDrag = {
                                  originX: clientX,
                                  originY: clientY,
                                  minPx: touch ? TOUCH_MOVE_MIN_PX : DRAG_SLOP_PX,
                                  engage: () =>
                                    dragActions.startMove(
                                      baseEvent,
                                      dayIdx,
                                      slotOffset,
                                      pressSlot,
                                      isRecur,
                                    ),
                                }
                                if (!touch) {
                                  pendingDragRef.current = drag
                                  return
                                }
                                holdThenDrag({ pointerId, x: clientX, y: clientY }, drag)
                              }
                            }
                      }
                      onResizeStart={
                        isOverflow || onEventResize === undefined
                          ? undefined
                          : (ev, edge) => {
                              const { pointerId, type, x } = pressPointerRef.current
                              if (isIgnoredPointer(pointerId)) return
                              gestureRef.current = { pointerId, type }
                              setShrunk(null)
                              const baseEvent = isRecur
                                ? localEvents.find((e) => e.id === originalId)!
                                : ev
                              const y = pressYRef.current
                              const pressSlot = pointerToSlot(y)
                              const seed = resizeSeed(ev, edge, pressSlot)
                              const start =
                                edge === 'end'
                                  ? dragActions.startResizeEnd
                                  : dragActions.startResizeStart
                              const engage = (): void =>
                                start(baseEvent, dayIdx, seed, isRecur, pressSlot)
                              if (type === 'touch') {
                                holdThenDrag(
                                  { pointerId, x, y },
                                  { originX: x, originY: y, minPx: TOUCH_MOVE_MIN_PX, engage },
                                )
                                return
                              }
                              // A pen resizes at once, and the page must not pan under it.
                              if (type === 'pen') touchArmedRef.current = true
                              engage()
                            }
                      }
                    />
                  )
                  // A chip clipped by a fixed window lays out by the span drawn (#350).
                  const clipped =
                    drawn.cutStart || drawn.cutEnd ? (
                      <ChipDrawnMinutesContext.Provider key={key} value={drawn.end - drawn.start}>
                        {chip}
                      </ChipDrawnMinutesContext.Provider>
                    ) : (
                      chip
                    )
                  // A chip lays out by the height it is drawn at, so no line of it is cut.
                  const sized = (
                    <ChipDrawnHeightContext.Provider
                      key={key}
                      value={((drawn.end - drawn.start) * hourHeight) / MINUTES_PER_HOUR}
                    >
                      {clipped}
                    </ChipDrawnHeightContext.Provider>
                  )
                  // A whole-day piece (a middle day, a first day from 00:00, a 0-24 event) says
                  // it continues all day (#381, #425).
                  return coversWholeDay(evt) ? (
                    <ChipContinuesAllDayContext.Provider
                      key={key}
                      value={continuationOf(evt, pieceSources)}
                    >
                      {sized}
                    </ChipContinuesAllDayContext.Provider>
                  ) : (
                    sized
                  )
                })}
              </div>
              {/* Ghost: create (spans multiple columns) */}
              {dragMode.type === 'creating' &&
                dayIdx >= Math.min(dragMode.startDayIdx, dragMode.currentDayIdx) &&
                dayIdx <= Math.max(dragMode.startDayIdx, dragMode.currentDayIdx) && (
                  <GhostEvent
                    startSlot={Math.min(dragMode.startSlot, dragMode.currentSlot)}
                    endSlot={Math.max(dragMode.startSlot, dragMode.currentSlot) + 1}
                    hourStart={effectiveHourStart}
                    hourCount={effectiveHourCount}
                    clip={fixedWindow}
                  />
                )}
              {/* Ghost: move — all recurrence columns + current drag column */}
              {dragMode.type === 'moving' &&
                (dragMode.dayIdx === dayIdx ||
                  getRecurDayIndices(dragMode.event, days).includes(dayIdx)) && (
                  <GhostEvent
                    startSlot={movedGhostStart(dragMode)}
                    endSlot={movedGhostStart(dragMode) + eventDurationSlots(dragMode.event)}
                    hourStart={effectiveHourStart}
                    hourCount={effectiveHourCount}
                    clip={fixedWindow}
                    color={dragMode.event.color}
                    colorHex={dragMode.event.colorHex}
                  />
                )}
              {/* Ghost: resize start or end — all recurrence columns */}
              {resizeGhost &&
                (resizeGhost.drag.dayIdx === dayIdx ||
                  getRecurDayIndices(resizeGhost.drag.event, days).includes(dayIdx)) && (
                  <GhostEvent
                    startSlot={resizeGhost.start}
                    endSlot={resizeGhost.end}
                    hourStart={effectiveHourStart}
                    hourCount={effectiveHourCount}
                    clip={fixedWindow}
                    color={resizeGhost.drag.event.color}
                    colorHex={resizeGhost.drag.event.colorHex}
                  />
                )}
              {/* Ghost: recurrence-select */}
              {dragMode.type === 'recurrence-select' &&
                dayIdx >= Math.min(dragMode.startDayIdx, dragMode.currentDayIdx) &&
                dayIdx <= Math.max(dragMode.startDayIdx, dragMode.currentDayIdx) && (
                  <GhostEvent
                    startSlot={timeToSlot(dragMode.event.start)}
                    endSlot={endToSlot(dragMode.event.end, dragMode.event.start)}
                    hourStart={effectiveHourStart}
                    hourCount={effectiveHourCount}
                    clip={fixedWindow}
                    color={dragMode.event.color}
                    colorHex={dragMode.event.colorHex}
                    label="Recur"
                  />
                )}
              {pendingCreate?.startDayIdx === dayIdx && (
                <Popover
                  open
                  // `open` is hardcoded, so Radix only ever invokes this to REQUEST a
                  // close (Escape / outside click) — always a dismiss. Submit and Cancel
                  // unmount the popover directly and never route through here.
                  onOpenChange={() => closePendingCreate(true)}
                >
                  <PopoverTrigger asChild>
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        top: `${((pendingCreate.startSlot / SLOTS_PER_HOUR - effectiveHourStart) / effectiveHourCount) * 100}%`,
                        height: 0,
                        left: 0,
                        right: 0,
                      }}
                    />
                  </PopoverTrigger>
                  <PopoverContent
                    aria-label="New event"
                    className="w-72 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-0"
                    side="bottom"
                    collisionPadding={8}
                    onInteractOutside={createReturnFocus.onInteractOutside}
                    onCloseAutoFocus={createReturnFocus.onCloseAutoFocus}
                  >
                    <EventCreateForm
                      key={pendingCreate.openId}
                      startSlot={pendingCreate.startSlot}
                      endSlot={pendingCreate.endSlot}
                      date={pendingCreate.date}
                      dayCount={pendingCreate.currentDayIdx - pendingCreate.startDayIdx + 1}
                      days={days}
                      startDayIdx={pendingCreate.startDayIdx}
                      currentDayIdx={pendingCreate.currentDayIdx}
                      use24h={use24h}
                      createActivityOptions={createActivityOptions}
                      initialActivityId={pendingCreate.activityId}
                      initialDraft={pendingCreate.draft}
                      onCreateActivityRequest={
                        onCreateActivityRequest !== undefined
                          ? (slot) => {
                              onCreateActivityRequest(slot)
                              setPendingCreate(null)
                            }
                          : undefined
                      }
                      onSubmit={(event) => {
                        // The form already emits fully-correct local-wall-clock ISO bounds
                        // (`date` prop === this slot's local day; overnight end carries the
                        // next local day). Use them directly — a single-day recompose would
                        // clobber an overnight end back onto the start day. A Shift+drag across
                        // days creates one separate one-off event per dragged day, the same
                        // wall-clock range on each local day (no series fields; a weekly repeat
                        // is the app's choice, not the drag's).
                        const dayCount = pendingCreate.currentDayIdx - pendingCreate.startDayIdx + 1
                        for (const copy of fanOutCreate(event, dayCount)) handleEventCreate(copy)
                        closePendingCreate(false)
                      }}
                      onCancel={() => closePendingCreate(true)}
                      moreOptionsLabel={createMoreOptionsLabel}
                      onMoreOptions={
                        onCreateMoreOptions !== undefined
                          ? (draft) => {
                              const dayCount =
                                pendingCreate.currentDayIdx - pendingCreate.startDayIdx + 1
                              // The app's form takes focus next, however late it opens.
                              createReturnRef.current = null
                              closePendingCreate(false)
                              onCreateMoreOptions({ ...fanOutCreate(draft, dayCount)[0], dayCount })
                            }
                          : undefined
                      }
                    />
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )
        })}
      </div>

      {hiddenByDay && (
        <SleepZoneRow
          side="after"
          days={days}
          hidden={hiddenByDay}
          // Never 24: no event starts at or after midnight, so a window to 24 hides none after it.
          edge={formatHour(effectiveHourStart + effectiveHourCount, use24h)}
          asleep={hiddenSides.after}
          gridTemplateColumns={gridTemplateColumns}
          chipActions={chipActions}
          pieceKey={keyOf}
          focusDay={focusDayHeader}
        />
      )}
    </div>
  )
}
