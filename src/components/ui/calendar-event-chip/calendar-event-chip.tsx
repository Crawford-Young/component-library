import * as React from 'react'
import { cva } from 'class-variance-authority'
import { ChipContinuesAllDayContext, type ChipContinuation } from './continues-all-day'
import { FORCED_COLORS_EDGE } from './forced-colors-edge'
import { SELECTED_FORCED_COLORS, SELECTED_RING } from './selected-ring'
import { ChipDrawnHeightContext, chipFit, MAX_DESCRIPTION_LINES } from './drawn-height'
import { ChipDrawnMinutesContext } from './drawn-minutes'
import {
  AlignRight,
  Check,
  CircleCheck,
  Clock,
  Flame,
  Lock,
  LockOpen,
  MapPin,
  Pencil,
  X,
} from 'lucide-react'
import { customColorStyle } from '@/lib/color'
import { CHILD_FOCUS_BANDS, FOCUS_BANDS, FOCUS_OUTLINE, HAS_HANDOFF } from '@/lib/focus'
import { MS_PER_MINUTE } from '@/lib/minutes'
import { useOverflowTabStop } from '@/lib/use-overflow-tab-stop'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ColorSwatchPicker } from '@/components/ui/color-swatch-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  POPOVER_COLLISION_PADDING_PX,
  popoverPlacementFor,
  type PopoverPlacement,
} from './popover-side'
import { TimeInput } from '@/components/ui/time-input'
import { SHORT_DAY_NAMES } from '@/lib/day-names'
import { armClickGuard, CLICK_GUARD_EXPIRY_MS } from './click-guard'
import { useReturnFocus } from './return-focus'

export type CalendarEventColor =
  | 'default'
  | 'blue'
  | 'violet'
  | 'green'
  | 'red'
  | 'amber'
  | 'pink'
  | 'cyan'
  | 'indigo'
  | 'teal'
  | 'orange'
  | 'rose'
  | 'sky'
  | 'fuchsia'
  | 'lime'

export type DayOfWeek = 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

export interface CalendarEvent {
  readonly id: string
  readonly title: string
  /**
   * One line of plain text under the title and time, e.g. a workout's "5 exercises, 45 min".
   * Drawn on a timed chip of 30 minutes or more with room for the line, cut with an ellipsis where
   * it is too wide; it comes before `location` and `description`. The chip's default popover always
   * shows it; month pills, the "+N more" list and the all-day row draw only the title. While drawn
   * it is part of the chip's accessible name, as every visible line is. Display-only: no library
   * UI edits it, and the event callbacks return it unchanged.
   */
  readonly subtitle?: string
  /**
   * Input: any string `new Date()` parses (a `Z` instant, an offset, or offset-less text read as
   * browser-local), always read as an instant. A callback that changes a time emits it as a
   * `toISOString()` instant or offset-less local wall-clock text (`YYYY-MM-DDTHH:MM:SS`), see each
   * `onEvent*` prop. Toggle, delete, duplicate and a resize's other edge return the input string
   * unchanged; a popover save re-emits both times as `toISOString()` instants even when unedited.
   */
  readonly start: string
  /** Same formats as `start`. */
  readonly end: string
  /**
   * All-day events span `[start, end)`: `start` is the local midnight of the first day and `end`
   * the exclusive local midnight after the last day (a one-day event ends at the next midnight).
   */
  readonly allDay?: boolean
  readonly color?: CalendarEventColor
  /**
   * An arbitrary chip colour as a CSS hex value, `#rgb` or `#rrggbb` (e.g. an imported calendar's
   * own colour). When set and valid it wins over `color`. Only the background is needed: the text
   * is black or white, whichever has the higher contrast on it, and one of the two always reaches
   * at least 4.5:1. Any other value is ignored, and the chip falls back to `color`. Painted on the
   * week view's timed chips, all-day row and drag ghosts, and on month view pills; a custom chip's
   * focus rings are drawn in its text colour. A named colour replaces it: picking a swatch in the
   * chip's edit form, or an `editSelected` patch with `color` and no `colorHex`, emits the event
   * with `colorHex: undefined` (explicitly, so a consumer merging the change drops it too).
   */
  readonly colorHex?: string
  readonly description?: string
  readonly location?: string
  /**
   * @deprecated Recurring creation/editing moved app-side (activity schedules). Still consumed by
   * `WeekCalendarView`'s display fan-out — an event carrying `recurrenceDays` renders on each
   * listed weekday in the current week — but no library UI edits it anymore. Removal is a later
   * wave, if ever.
   */
  readonly recurrenceDays?: readonly DayOfWeek[]
  /**
   * @deprecated Recurring creation/editing moved app-side. Retained as a display-only field on
   * the public shape; no library UI writes it.
   */
  readonly recurrenceFrequency?: RecurrenceFrequency
  /**
   * @deprecated Recurring creation/editing moved app-side. Total occurrence count (e.g. weeks)
   * for the event's recurrence. Retained as a display-only field on the public shape so typed
   * consumers can read/write it without a cast; no library UI writes it. `WeekCalendarView` does
   * not read this field for display.
   */
  readonly recurrenceCount?: number
  /**
   * @deprecated Recurring creation/editing moved app-side. Previously seeded the chip's (now
   * removed) edit-popover Days picker. Retained as a display-only field on the public shape; no
   * library UI reads or writes it anymore. `WeekCalendarView`'s display fan-out is driven by
   * `recurrenceDays`, not this field.
   */
  readonly seriesDays?: readonly DayOfWeek[]
  /** Whether the event has been marked complete. Toggled via `onToggleComplete`. */
  readonly completed?: boolean
  /** Opt-in for the chip's one-click complete circle (renders only when a toggle handler is also wired). */
  readonly completable?: boolean
  /**
   * @deprecated Streak computation moved app-side. Retained as a display-only field: when > 0 it
   * still renders as flame+count on the chip's time line, and as "N-day streak" in the default
   * popover (#344). No library UI writes it.
   */
  readonly streak?: number
  /**
   * App-persisted lock flag. When `true`, the chip blocks drag/resize only — popover, quick
   * edit/delete, and complete-toggle all keep working. Toggled via `onToggleLock`.
   */
  readonly locked?: boolean
  /**
   * Id of the activity this event was created from, if any. `null`/absent means the event has
   * no backing activity. Drives the popover's "Edit activity" action (only shown when both this
   * is non-null and `onEditActivity` is provided).
   */
  readonly activityId?: string | null
}

// All bg values verified ≥4.5:1 contrast with white text (WCAG AA)
export const eventColorVariants = cva('overflow-hidden rounded px-1 text-[10px] font-medium', {
  variants: {
    color: {
      default: 'bg-event-default text-event-foreground',
      blue: 'bg-event-blue text-event-foreground',
      violet: 'bg-event-violet text-event-foreground',
      green: 'bg-event-green text-event-foreground',
      red: 'bg-event-red text-event-foreground',
      amber: 'bg-event-amber text-event-foreground',
      pink: 'bg-event-pink text-event-foreground',
      cyan: 'bg-event-cyan text-event-foreground',
      indigo: 'bg-event-indigo text-event-foreground',
      teal: 'bg-event-teal text-event-foreground',
      orange: 'bg-event-orange text-event-foreground',
      rose: 'bg-event-rose text-event-foreground',
      sky: 'bg-event-sky text-event-foreground',
      fuchsia: 'bg-event-fuchsia text-event-foreground',
      lime: 'bg-event-lime text-event-foreground',
    },
  },
  defaultVariants: { color: 'default' },
})

export interface CalendarEventChipProps {
  readonly event: CalendarEvent
  readonly style: React.CSSProperties
  readonly expanded?: boolean
  readonly onClick?: (event: CalendarEvent) => void
  readonly onEdit?: (event: CalendarEvent) => void
  readonly onDelete?: (event: CalendarEvent) => void
  readonly onToggleComplete?: (event: CalendarEvent) => void
  readonly onToggleLock?: (event: CalendarEvent) => void
  /**
   * The lock button's accessible name while the event is unlocked: the action a press takes.
   * Default `"Lock event"`. The button carries no `aria-pressed`; the name is the state cue.
   */
  readonly lockLabel?: string
  /** The lock button's accessible name while the event is locked. Default `"Unlock event"`. */
  readonly unlockLabel?: string
  /** The word a locked event's trigger name carries, after a comma. Default `"locked"`. */
  readonly lockedLabel?: string
  /**
   * Fires the popover's "Edit activity" action. The action only renders when this is provided
   * AND `event.activityId` is non-null.
   */
  readonly onEditActivity?: (event: CalendarEvent) => void
  /**
   * Fires the popover's "Duplicate" action. The action renders whenever this is
   * provided (no `activityId` requirement); it closes the popover and fires with
   * the event, taking no other action.
   */
  readonly onDuplicate?: (event: CalendarEvent) => void
  readonly onMoveStart?: (
    event: CalendarEvent,
    clientY: number,
    clientX: number,
    shiftKey: boolean,
  ) => void
  readonly onResizeStart?: (event: CalendarEvent, edge: 'start' | 'end') => void
  /**
   * A locked chip still starts moves and resizes (and shows its resize strips). For a view that
   * confirms locked changes itself (`confirmLockedChange`); default `false`, a locked chip is fixed.
   */
  readonly allowLockedDrag?: boolean
  /**
   * Shows the grab cursor while `onMoveStart` is set and the chip is draggable. Default `true`. A
   * view that arms `onMoveStart` for something other than a plain move (shift+drag recurrence
   * select) passes `false`, so the cursor does not promise a move the drag cannot do.
   */
  readonly grabCursor?: boolean
  readonly renderPopover?: (event: CalendarEvent) => React.ReactNode
  readonly className?: string
  readonly use24h?: boolean
  /**
   * Part of the view's multi-selection: draws a ring and appends ", selected" (sr-only) to the
   * trigger's accessible name. No `aria-pressed`: the trigger's action is still "open" (a touch tap
   * under `tapToSelect` aside).
   */
  readonly selected?: boolean
  /**
   * Opts the chip into multi-select. Ctrl/Cmd+click, Ctrl/Cmd+Enter or Ctrl/Cmd+Space, and a 500ms touch
   * long-press (finger kept within 8px) fire this instead of opening the popover / `onClick`. On a
   * chip a finger can move or resize, the long press fires on release, so a drag after any hold
   * length stays a drag.
   * Absent: those gestures behave exactly as before (Ctrl+click opens the popover).
   */
  readonly onSelectToggle?: (event: CalendarEvent) => void
  /**
   * A touch tap fires `onSelectToggle` too, instead of opening the popover / `onClick`; a tap while
   * the popover is open closes it. The view sets this while a selection exists that a tap can
   * change, so after one long press each tap adds or removes an event. A mouse or pen click and the
   * keyboard are unchanged. No effect without `onSelectToggle`.
   */
  readonly tapToSelect?: boolean
  /**
   * Renders an `aria-hidden`, unfocusable strip down the chip's right edge, below the 24px quick-action
   * cluster (which would otherwise cover it) and above the 6px bottom resize handle; a 30-minute chip
   * keeps an 8px strip above the handle (drawn over the cluster's right 8px, which reaches it), and a
   * chip under 22px tall (15 minutes) gives the handle's corner up so its whole right edge stays
   * reachable. A mouse or pen pointer entering it calls this with the chip's bounding box at that
   * moment; touch never does. The view uses it to shrink the chip and free area beside it for a
   * drag-create. Absent: no strip.
   */
  readonly onEdgeHover?: (chipRect: DOMRect) => void
}

/** A touch held this long (ms) without moving toggles the chip's selection. */
const LONG_PRESS_MS = 500
/** How the chip's name says its day, as the week view's create buttons do. */
const SPOKEN_DAY: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }
/** A middle-day continuation's time text (#381), in the chip's name. */
const CONTINUES_ALL_DAY = 'continues all day'
/** The same, as its own line in the popover, over the whole event's range (#427). */
const CONTINUES_ALL_DAY_LINE = 'Continues all day'
/** Finger travel (px) that cancels a pending long-press; a resting finger wobbles this much. */
const LONG_PRESS_SLOP_PX = 8

/** A resize chip with less than this (px) between its strips moves instead under a finger. */
const MIN_MOVE_BAND_PX = 24

interface PendingLongPress {
  readonly timer: ReturnType<typeof setTimeout>
  readonly x: number
  readonly y: number
  /** Held long enough on a chip that can be dragged: the release selects. */
  held: boolean
}

interface DraftEvent {
  title: string
  /** Unset while the event shows a valid `colorHex`: no swatch is selected until one is picked. */
  color: CalendarEventColor | undefined
  location: string
  description: string
  startTime: string
  endTime: string
}

function fmt24h(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0')
  const m = d.getMinutes().toString().padStart(2, '0')
  return `${h}:${m}`
}

/** Parses a zero-padded "HH:MM" draft time (as produced by `TimeInput`) into `[hour, minute]`. */
function parseHHMM(time: string): [hour: number, minute: number] {
  const [h, m] = time.split(':')
  return [Number(h), Number(m)]
}

/**
 * Builds the edit form's initial draft from an event. Recurrence editing was removed from the
 * chip popover (recurring creation/editing moved app-side), so the draft no longer seeds any
 * recurrence day/frequency state — an edit preserves the event's stored recurrence fields
 * untouched via the `...event` spread in `handleSave`.
 *
 * Start/End are seeded from the LOCAL wall-clock of the event's instants — matching exactly
 * what the chip and popover already display (`formatTimeRange`, both driven by local `Date`
 * getters). Reading the ISO's own written clock digits (e.g. via `ev.start.substring(11, 16)`)
 * is wrong whenever the ISO carries an explicit offset or "Z": that substring is the offset's
 * own clock, not the viewer's local one, and seeding from it is the root cause of the
 * post-save time jump this fixes.
 */
function toDraft(ev: CalendarEvent): DraftEvent {
  return {
    title: ev.title,
    color: customColorStyle(ev.colorHex) !== undefined ? undefined : (ev.color ?? 'default'),
    location: ev.location ?? '',
    description: ev.description ?? '',
    startTime: fmt24h(new Date(ev.start)),
    endTime: fmt24h(new Date(ev.end)),
  }
}

/** A local 12-hour clock time without its period, e.g. "8:05". */
function fmt12h(d: Date): string {
  const h = d.getHours() % 12 || 12
  const m = d.getMinutes().toString().padStart(2, '0')
  return `${h}:${m}`
}

function period(d: Date): 'AM' | 'PM' {
  return d.getHours() < 12 ? 'AM' : 'PM'
}

function formatTimeRange(start: string, end: string, use24h = false): string {
  const s = new Date(start)
  const e = new Date(end)
  if (use24h) {
    return `${fmt24h(s)}–${fmt24h(e)}`
  }
  const sPeriod = period(s)
  const ePeriod = period(e)
  if (sPeriod === ePeriod) {
    return `${fmt12h(s)}–${fmt12h(e)} ${sPeriod}`
  }
  return `${fmt12h(s)} ${sPeriod}–${fmt12h(e)} ${ePeriod}`
}

/**
 * The whole event's range on a middle-day continuation's popover (#427): each end's local weekday,
 * date and clock time, e.g. "Mon 4, 8:00 PM – Thu 7, 8:00 AM". The date keeps an event of a week or
 * more from reading as starting and ending on the same weekday.
 */
function formatContinuationRange(whole: ChipContinuation, use24h: boolean): string {
  const end = (d: Date): string =>
    `${SHORT_DAY_NAMES[d.getDay()]} ${d.getDate()}, ${use24h ? fmt24h(d) : `${fmt12h(d)} ${period(d)}`}`
  return `${end(new Date(whole.start))} – ${end(new Date(whole.end))}`
}

function InlineStreak({
  streak,
  scaled,
}: {
  readonly streak: number
  /** Beside text scaled to a low chip: the flame takes the text's size. */
  readonly scaled: boolean
}): React.JSX.Element {
  return (
    <span className="ml-1 inline-flex shrink-0 items-center gap-0.5 align-bottom">
      <Flame className={scaled ? 'h-[1em] w-[1em]' : 'h-2.5 w-2.5'} aria-hidden />
      <span aria-hidden>{streak}</span>
      <span className="sr-only">{`${streak}-day streak`}</span>
    </span>
  )
}

const inputCls = `w-full rounded border border-input bg-background px-2 py-1 text-xs text-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`

const labelCls = 'mb-0.5 block text-[11px] font-medium text-muted-foreground'

/** The event popover's width in px. Keep in sync with its `w-72` class. */
const POPOVER_WIDTH_PX = 288
/** The event popover opens flush against the chip. */
const POPOVER_SIDE_OFFSET_PX = 0
/** Its placement before it first opens: beside the chip, as on a desktop. */
const BESIDE: PopoverPlacement = { side: 'right', sideOffset: POPOVER_SIDE_OFFSET_PX }

/** An event shorter than this (ms) renders as a one-line chip: title, then start time (#268). */
const SHORT_EVENT_MS = 30 * MS_PER_MINUTE

/**
 * A one-line chip's row height (#345): one line, or as many whole lines (`1lh`, the title's line)
 * as the chip holds, so a wrapped time shows on line two once two fit (25px at 10px text). Where
 * the chip's height is not definite the percentage computes to auto: the row's natural height.
 * Browsers without `round()` keep one line.
 */
const SHORT_LINES_CLS = 'supports-[height:round(down,1px,1px)]:h-[max(1lh,round(down,100%,1lh))]'

/**
 * The same for a longer event on one line because its chip is drawn low. Line two is the 9px time,
 * 1.25px lower than the title's line, so a 24px chip (30 minutes at an `hourHeight` of 48) shows
 * both lines whole.
 */
const LOW_CHIP_LINES_CLS =
  'supports-[height:round(down,1px,1px)]:h-[max(1lh,round(down,calc(100%+1.25px),1lh))]'

// Every cluster button is a 24x24 box around its 12px icon, so each meets the WCAG 2.5.8 / axe
// target-size minimum on its own (#222). The spacing exception can't apply here: the cluster sits
// on top of the trigger button, so any smaller box is centred inside another target. Square, not
// rounded-full: browsers hit-test the border radius, so a circle would take clicks on a 24px disc,
// not the 24x24 box axe measures. The last one sits in the root's top-right corner and takes its
// radius from the cluster, so its bands follow the corner instead of being cut by it (#294).
// In forced colours a focused button fills with Canvas, the chip's own fill there, so its ring
// covers the chip's 1px `::after` edge where the two meet: a translucent Highlight ring over it
// read 1px wide on those sides (#432). Only on focus, so the edge shows behind a resting lock.
const clusterButtonCls = `pointer-events-auto flex h-6 w-6 shrink-0 items-center justify-center last:rounded-tr-[inherit] ${FOCUS_BANDS} forced-colors:focus-visible:bg-[color:Canvas]`

// At rest: invisible but still keyboard-reachable (opacity, not display:none). Revealed on chip
// hover/focus-within, and independently on the button's own focus-visible so Tab lands on it
// even if focus-within support/timing is inconsistent.
const revealCls =
  'opacity-0 pointer-events-none motion-safe:transition-opacity group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto'

/*
 * Focus rings on a chip (#288), the same on its trigger and its cluster buttons: two bands inside
 * the focused box, 1px of `--ring` at its edge, then 2px of the text colour. The text colour
 * reaches 4.5:1 on the fill, named or `colorHex` (#277); `--ring` reaches 3:1 on the page in
 * either theme, so the edge shows even where the text colour matches the page. Inside the box,
 * because the chip root clips its text: an outset ring on the trigger, which fills the root top
 * to bottom, lost its top and bottom. The trigger's bands are drawn by the root (`:has`), so they
 * run along the chip's own edge, in its side padding clear of the text; a shadow utility, so
 * Tailwind layers it beside the selected ring (outside the box) instead of replacing it. Forced
 * colours drop box-shadows and repaint a transparent outline instead (#293), which the root also
 * draws, 2px inside its edge, so it too sits in the side padding rather than over the first 2px
 * of the title and time (#294). Without `:has()` the trigger draws the bands itself (#294).
 */
const chipRootFocusCls = CHILD_FOCUS_BANDS

/*
 * A chip too narrow for its title is a colour block with no text (#289). The title claims a
 * first glyph and an ellipsis (#287): 2.15em, the widest letter plus ellipsis across common
 * sans fonts (DejaVu Sans "W…" 2.10em, Inter "%…" 1.96em), or 2.4em where the first glyph is an
 * emoji (about 1.25em, so 2.2em with the ellipsis). Inside a container (WeekCalendarView makes
 * each chip one) a size query reads the chip's content box, inside its side padding. A container
 * query's em is the container's font size, the chip's own text size, so every threshold follows
 * a consumer `className` that changes it (#297). Where the content box is under the claim, the
 * trigger reaches 2px into each side padding (`reach`), so the claim fits down to a content box
 * 4px under it and a ~27px phone overlay shows "W…" (0.47.2 blanked it); its text then starts 2px
 * in, 1px inside the focus ring's text-colour band (#288). Under that, each text line is clipped
 * away as `sr-only` does (`textless`), so the trigger's accessible name, built from that text (#167),
 * is unchanged, and the trigger itself still fills the chip, takes taps and draws the focus ring.
 * A locked chip's title keeps 1rem (`pr-4`) beside its resting lock only where the claim still
 * fits beside it; under that the lock gives way to the title: it hides (`lockHide`) and the
 * title takes the reserve back (`reserveDrop`), both important to outrank the lock's other
 * display variants and the reserves' `pr-4`. The lock stays in the popover and `lockedLabel` in
 * the name. No container means no match: a standalone chip renders as before.
 * The `textless` band is `max-width: claim - 4.02px` (inclusive; the 0.02 epsilon stands for "under"
 * the claim's reach edge) and the `lockHide` / `reserveDrop` band starts at its negation,
 * `not (max-width: claim - 4.02px)`, so the two are exact complements and the seam is closed by
 * construction: at every width, in every engine, one band applies. Complementary `min-width` /
 * `max-width` (or range) queries were not: Chromium lays out in 1/64px steps and matched both
 * within one step (a colour block without its lock). Sweep: `calendar-chip-narrow-titles.spec.ts`
 * (#306, #329).
 */
interface TitleFit {
  /** The trigger's reach into the side padding where the content box is under the claim. */
  readonly reach: string
  /** Clips every text line away where even the reach leaves the title under its claim. */
  readonly textless: string
  /** Hides a locked chip's resting lock where the claim fits, but not beside the lock. */
  readonly lockHide: string
  /** Drops the title's lock reserve over the same widths. */
  readonly reserveDrop: string
}
/**
 * By whether the title starts with an emoji. Whole class strings, so Tailwind sees each one; the
 * em values are pinned to `title-claim.ts` by a unit test (#374).
 */
export const TITLE_FIT = {
  letter: {
    reach:
      '[@container(max-width:2.148em)]:-mx-0.5 [@container(max-width:2.148em)]:w-[calc(100%+4px)]',
    textless: '[@container(max-width:calc(2.15em_-_4.02px))]:sr-only',
    lockHide:
      '[@container(not_(max-width:calc(2.15em_-_4.02px)))_and_(max-width:calc(2.15em_+_1rem_-_0.02px))]:!hidden',
    reserveDrop:
      '[@container(not_(max-width:calc(2.15em_-_4.02px)))_and_(max-width:calc(2.15em_+_1rem_-_0.02px))]:!pr-0',
  },
  emoji: {
    reach:
      '[@container(max-width:2.398em)]:-mx-0.5 [@container(max-width:2.398em)]:w-[calc(100%+4px)]',
    textless: '[@container(max-width:calc(2.4em_-_4.02px))]:sr-only',
    lockHide:
      '[@container(not_(max-width:calc(2.4em_-_4.02px)))_and_(max-width:calc(2.4em_+_1rem_-_0.02px))]:!hidden',
    reserveDrop:
      '[@container(not_(max-width:calc(2.4em_-_4.02px)))_and_(max-width:calc(2.4em_+_1rem_-_0.02px))]:!pr-0',
  },
} as const satisfies Record<'letter' | 'emoji', TitleFit>
/** A title whose first glyph draws as an emoji: a pictograph, a flag or a keycap. */
export const EMOJI_FIRST =
  /^(?:[\p{Extended_Pictographic}\p{Regional_Indicator}]|[#*0-9]\uFE0F?\u20E3)/u
// The resting lock's 12px icon sits 2px in from the chip's right edge, so a chip under 14px
// (6px inside its padding) would cut it. Important: the indicator's other display variants
// (`flex` inside narrow containers and on coarse pointers) must not bring it back.
const LOCK_TOO_NARROW_CLS = '[@container(max-width:5.98px)]:!hidden'

/** Classes that depend on whether the chip is wide enough for its on-chip cluster. */
interface ClusterRoom {
  /** The cluster wrapper's display where it fits. */
  readonly show: string
  /** Title room at rest for a locked chip's 24px lock button. */
  readonly restReserve: string
  /** Title room on hover / focus-within (one 24px box per cluster button) for an unlocked chip. */
  readonly hoverReserve: string
  /** The same for a locked chip, which keeps its resting lock's 16px where the cluster can't fit. */
  readonly lockedHoverReserve: string
  /** The resting lock where the cluster's own lock button shows instead. */
  readonly lockHide: string
  /**
   * The resting lock stepping aside while the cluster is revealed over the corner. Absent on the
   * 4-button row: a chip reaches 4 buttons only with the lock wired, and then the cluster's own
   * lock replaces the resting one (`lockHide`), so nothing steps aside (#327).
   */
  readonly lockStepAside?: string
}

// By cluster button count (#268). The cluster shows from `sm` up, as it always has, except inside
// a container narrower than its 24px boxes plus 56px, so a title always keeps room beside it: on
// a narrow overlay the revealed cluster covered the label, and one click meant to open the event
// deleted it. The chip is not a container itself (a size container without a definite width
// collapses to its padding); WeekCalendarView makes its chips containers. A max-width container
// query with no container never matches, so a standalone chip renders as it did before. The
// narrow rules repeat their wide rule's variants (`sm`, fine pointer) so Tailwind emits them
// after it. Hover / focus scoped to fine pointers: a tablet keeps hover / focus-within
// sticky after a tap, but a coarse pointer never shows the cluster. Whole class strings, so
// Tailwind's scanner sees every one.
// The thresholds stay in px on purpose (#300): unlike the title claim (`TITLE_FIT`, em, #297),
// most of the room is fixed-px parts. Each button is a 24px target whatever the font size (axe
// `target-size`, #222), and the title reserves beside them (`pr-4`, `pr-6`, 24px steps) are px
// too, so an em threshold would move the show/hide point away from the reserves it has to match.
// The 56px minimum title room is also kept px: letting it grow with the font would be a layout
// change to how much title a cluster must leave, not a unit fix.
const CLUSTER_ROOM: readonly (ClusterRoom | undefined)[] = [
  undefined,
  {
    show: 'sm:flex [@container(max-width:79.98px)]:hidden',
    restReserve: 'sm:pr-6 [@container(max-width:79.98px)]:pr-4',
    hoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-6 sm:[@media(pointer:fine)]:group-focus-within:pr-6 sm:[@media(pointer:fine)]:[@container(max-width:79.98px)]:group-hover:pr-0 sm:[@media(pointer:fine)]:[@container(max-width:79.98px)]:group-focus-within:pr-0',
    lockedHoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-6 sm:[@media(pointer:fine)]:group-focus-within:pr-6 sm:[@media(pointer:fine)]:[@container(max-width:79.98px)]:group-hover:pr-4 sm:[@media(pointer:fine)]:[@container(max-width:79.98px)]:group-focus-within:pr-4',
    lockHide: 'sm:hidden [@container(max-width:79.98px)]:flex',
    lockStepAside:
      'sm:[@media(pointer:fine)]:group-hover:hidden sm:[@media(pointer:fine)]:group-focus-within:hidden sm:[@media(pointer:fine)]:[@container(max-width:79.98px)]:group-hover:flex sm:[@media(pointer:fine)]:[@container(max-width:79.98px)]:group-focus-within:flex',
  },
  {
    show: 'sm:flex [@container(max-width:103.98px)]:hidden',
    restReserve: 'sm:pr-6 [@container(max-width:103.98px)]:pr-4',
    hoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-12 sm:[@media(pointer:fine)]:group-focus-within:pr-12 sm:[@media(pointer:fine)]:[@container(max-width:103.98px)]:group-hover:pr-0 sm:[@media(pointer:fine)]:[@container(max-width:103.98px)]:group-focus-within:pr-0',
    lockedHoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-12 sm:[@media(pointer:fine)]:group-focus-within:pr-12 sm:[@media(pointer:fine)]:[@container(max-width:103.98px)]:group-hover:pr-4 sm:[@media(pointer:fine)]:[@container(max-width:103.98px)]:group-focus-within:pr-4',
    lockHide: 'sm:hidden [@container(max-width:103.98px)]:flex',
    lockStepAside:
      'sm:[@media(pointer:fine)]:group-hover:hidden sm:[@media(pointer:fine)]:group-focus-within:hidden sm:[@media(pointer:fine)]:[@container(max-width:103.98px)]:group-hover:flex sm:[@media(pointer:fine)]:[@container(max-width:103.98px)]:group-focus-within:flex',
  },
  {
    show: 'sm:flex [@container(max-width:127.98px)]:hidden',
    restReserve: 'sm:pr-6 [@container(max-width:127.98px)]:pr-4',
    hoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-[72px] sm:[@media(pointer:fine)]:group-focus-within:pr-[72px] sm:[@media(pointer:fine)]:[@container(max-width:127.98px)]:group-hover:pr-0 sm:[@media(pointer:fine)]:[@container(max-width:127.98px)]:group-focus-within:pr-0',
    lockedHoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-[72px] sm:[@media(pointer:fine)]:group-focus-within:pr-[72px] sm:[@media(pointer:fine)]:[@container(max-width:127.98px)]:group-hover:pr-4 sm:[@media(pointer:fine)]:[@container(max-width:127.98px)]:group-focus-within:pr-4',
    lockHide: 'sm:hidden [@container(max-width:127.98px)]:flex',
    lockStepAside:
      'sm:[@media(pointer:fine)]:group-hover:hidden sm:[@media(pointer:fine)]:group-focus-within:hidden sm:[@media(pointer:fine)]:[@container(max-width:127.98px)]:group-hover:flex sm:[@media(pointer:fine)]:[@container(max-width:127.98px)]:group-focus-within:flex',
  },
  {
    show: 'sm:flex [@container(max-width:151.98px)]:hidden',
    restReserve: 'sm:pr-6 [@container(max-width:151.98px)]:pr-4',
    hoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-24 sm:[@media(pointer:fine)]:group-focus-within:pr-24 sm:[@media(pointer:fine)]:[@container(max-width:151.98px)]:group-hover:pr-0 sm:[@media(pointer:fine)]:[@container(max-width:151.98px)]:group-focus-within:pr-0',
    lockedHoverReserve:
      'sm:[@media(pointer:fine)]:group-hover:pr-24 sm:[@media(pointer:fine)]:group-focus-within:pr-24 sm:[@media(pointer:fine)]:[@container(max-width:151.98px)]:group-hover:pr-4 sm:[@media(pointer:fine)]:[@container(max-width:151.98px)]:group-focus-within:pr-4',
    lockHide: 'sm:hidden [@container(max-width:151.98px)]:flex',
  },
]

export function CalendarEventChip({
  event,
  style,
  expanded = false,
  onClick,
  onEdit,
  onDelete,
  onToggleComplete,
  onToggleLock,
  lockLabel = 'Lock event',
  unlockLabel = 'Unlock event',
  lockedLabel = 'locked',
  onEditActivity,
  onDuplicate,
  onMoveStart,
  onResizeStart,
  allowLockedDrag = false,
  grabCursor = true,
  renderPopover,
  className,
  use24h = false,
  selected = false,
  onSelectToggle,
  tapToSelect = false,
  onEdgeHover,
}: CalendarEventChipProps): React.JSX.Element {
  const [open, setOpen] = React.useState(false)
  const [placement, setPlacement] = React.useState<PopoverPlacement>(BESIDE)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const returnFocus = useReturnFocus(triggerRef)
  // Set by Cancel: the Edit button takes focus as it comes back.
  const returnToEditRef = React.useRef(false)
  const [isEditing, setIsEditing] = React.useState(false)
  const { ref: popoverRef, tabIndex: popoverTabIndex } = useOverflowTabStop()
  const [draft, setDraft] = React.useState<DraftEvent>(() => toDraft(event))
  const longPressRef = React.useRef<PendingLongPress | null>(null)
  // Set when a long-press toggled the selection: the browser's context menu must not open.
  const longPressFiredRef = React.useRef(false)
  // Until when (ms) a click on the trigger is a finger's: a click event doesn't say so in every
  // browser. A touch that ends with no click (a two-finger tap) must not claim a later one.
  const tapUntilRef = React.useRef(0)
  // Swallows the click that ends a long press, wherever it lands (#280).
  const disarmClickGuardRef = React.useRef<(() => void) | null>(null)

  function cancelLongPress(): void {
    if (longPressRef.current !== null) clearTimeout(longPressRef.current.timer)
    longPressRef.current = null
  }

  React.useEffect(
    () => () => {
      cancelLongPress()
      disarmClickGuardRef.current?.()
    },
    [],
  )

  // Swallows the click a long press ends in, then tells the view.
  function selectByLongPress(): () => void {
    longPressFiredRef.current = true
    tapUntilRef.current = 0
    disarmClickGuardRef.current?.()
    const disarm = armClickGuard(rootRef.current!.ownerDocument)
    disarmClickGuardRef.current = disarm
    onSelectToggle!(event)
    return disarm
  }

  function startLongPress(e: React.PointerEvent): void {
    longPressFiredRef.current = false
    tapUntilRef.current = e.pointerType === 'touch' ? Infinity : 0
    if (onSelectToggle === undefined || e.pointerType !== 'touch') return
    cancelLongPress()
    longPressRef.current = {
      x: e.clientX,
      y: e.clientY,
      held: false,
      timer: setTimeout(() => {
        // Selecting mid-press would shift the grid under a finger that may still drag.
        if (draggable) {
          longPressRef.current!.held = true
          return
        }
        longPressRef.current = null
        selectByLongPress()
      }, LONG_PRESS_MS),
    }
  }

  function handleOpenChange(next: boolean): void {
    if (next)
      setPlacement(popoverPlacementFor(rootRef.current!, POPOVER_WIDTH_PX, POPOVER_SIDE_OFFSET_PX))
    setOpen(next)
    if (!next) {
      setIsEditing(false)
      setDraft(toDraft(event))
    }
  }

  function handleEditClick(): void {
    setDraft(toDraft(event))
    setIsEditing(true)
  }

  function handleSave(): void {
    // Anchor the edit to the event's LOCAL calendar day (not the ISO's own written date —
    // that's the UTC/local mismatch this fixes) and rebuild real instants from the drafted
    // local HH:MM. `Date`'s constructor normalizes day overflow, so day + 1 on an overnight
    // end just works.
    const anchor = new Date(event.start)
    const [startHour, startMinute] = parseHHMM(draft.startTime)
    const [endHour, endMinute] = parseHHMM(draft.endTime)
    const isOvernight = draft.endTime < draft.startTime
    const start = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate(),
      startHour,
      startMinute,
    ).toISOString()
    const end = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + (isOvernight ? 1 : 0),
      endHour,
      endMinute,
    ).toISOString()
    // Recurrence editing was removed from the popover: an edit preserves the event's stored
    // recurrence fields (`recurrenceDays`/`recurrenceFrequency`/`recurrenceCount`/`seriesDays`)
    // untouched via the `...event` spread, so a fanned event keeps fanning out after an edit.
    // A swatch pick replaces the event's colour: `colorHex` is cleared explicitly, as location and
    // description are, so the drop survives a consumer merging the edit into its own record.
    const picked = draft.color !== undefined && draft.color !== toDraft(event).color
    onEdit!({
      ...event,
      title: draft.title,
      color: draft.color ?? event.color,
      ...(picked ? { colorHex: undefined } : {}),
      location: draft.location !== '' ? draft.location : undefined,
      description: draft.description !== '' ? draft.description : undefined,
      start,
      end,
    })
    setOpen(false)
    setIsEditing(false)
  }

  const heightPct = typeof style.height === 'string' ? parseFloat(style.height) : NaN
  // A grid chip (WeekCalendarView passes a % height) always shows when it starts (#268).
  const inGrid = !isNaN(heightPct)
  // A chip clipped by a fixed window lays out by the span drawn, not its full duration (#350).
  const drawnMinutes = React.useContext(ChipDrawnMinutesContext)
  const shownMs =
    drawnMinutes !== null && Number.isFinite(drawnMinutes)
      ? drawnMinutes * MS_PER_MINUTE
      : new Date(event.end).getTime() - new Date(event.start).getTime()
  // By the height it is drawn at too: at a small `hourHeight` a longer event has no room for the
  // title and the time on lines of their own, which cut both through the middle.
  const grid = chipFit(React.useContext(ChipDrawnHeightContext))
  const isShortEvent = shownMs < SHORT_EVENT_MS
  const isShort = isShortEvent || grid?.stacked === false
  const showTimeRange = expanded
  const showStartTime = !expanded && inGrid
  // A multi-day event's middle day (#381) runs midnight to midnight: it says it continues all
  // day, in the name and the popover, instead of a range that reads as zero length.
  const continuation = React.useContext(ChipContinuesAllDayContext)
  const continuesAllDay = continuation !== null
  const timeRange = continuesAllDay
    ? CONTINUES_ALL_DAY
    : formatTimeRange(event.start, event.end, use24h)
  const startDate = new Date(event.start)
  const displayHour = startDate.getHours() % 12 || 12
  const displayMin = startDate.getMinutes().toString().padStart(2, '0')
  const displayStartTime = use24h ? fmt24h(startDate) : `${displayHour}:${displayMin}`
  // Under the title and time, only lines that fit whole: the subtitle, the location, then the
  // description.
  const lines = grid?.detailLines(continuesAllDay ? 0 : 1) ?? Infinity
  // A blank subtitle would leave an empty line.
  const subtitle = event.subtitle?.trim() ? event.subtitle : null
  // By the drawn height where the grid gives one: an hour is about 4% of a day, but has the room.
  const showSubtitle =
    !isShort &&
    subtitle !== null &&
    (expanded || grid !== null || (inGrid && heightPct > 10)) &&
    lines >= 1
  const detailLines = lines - Number(showSubtitle)
  const showLocation =
    !isShort &&
    event.location !== undefined &&
    (expanded || (inGrid && heightPct > 10)) &&
    detailLines >= 1
  const descriptionLines = Math.min(MAX_DESCRIPTION_LINES, detailLines - Number(showLocation))
  const showDescription =
    !isShort && expanded && event.description !== undefined && descriptionLines >= 1
  const showCheckbox = event.completable === true && onToggleComplete !== undefined
  const showLock = onToggleLock !== undefined
  const isLocked = event.locked === true
  const dragBlocked = isLocked && !allowLockedDrag
  const canMove = onMoveStart !== undefined && grabCursor
  const draggable = !dragBlocked && (canMove || onResizeStart !== undefined)
  const showStreak = event.streak !== undefined && event.streak > 0
  // A blank title would leave the trigger and the dialog unnamed — fall back to "Event".
  const isUntitled = event.title.trim() === ''
  // #277: an arbitrary colour, inline over the variant's classes. Everything inside inherits its
  // text colour; nothing there sets a colour of its own or dims text with opacity.
  const custom = customColorStyle(event.colorHex)
  const showEditActivity =
    event.activityId !== undefined && event.activityId !== null && onEditActivity !== undefined
  // An event under 30 minutes never has room for the cluster beside its title and time (#268),
  // nor does a chip lower than the buttons: its actions go through the popover.
  const room =
    isShortEvent || grid?.clusterFits === false
      ? undefined
      : CLUSTER_ROOM[
          Number(onEdit !== undefined) +
            Number(onDelete !== undefined) +
            Number(showCheckbox) +
            Number(showLock)
        ]
  // The title's claim (#297), read past the leading spaces a rendered line drops.
  const fit: TitleFit = TITLE_FIT[EMOJI_FIRST.test(event.title.trimStart()) ? 'emoji' : 'letter']
  // Room on the right of the title so it never runs under what sits in the chip's top-right
  // corner (the cluster is an absolutely positioned sibling, see below). At rest that is only
  // what shows at rest: a locked chip's 16px resting lock (#242), or its 24px lock button where
  // the cluster fits and the lock is wired; nothing on an unlocked chip (#268). On hover /
  // focus-within (fine pointer, where the cluster fits) the cluster's full width. None where
  // the resting lock gives way to the title (#297).
  const titleReserve = cn(
    'motion-safe:transition-[padding]',
    isLocked && 'pr-4',
    isLocked && showLock && room?.restReserve,
    isLocked ? room?.lockedHoverReserve : room?.hoverReserve,
    isLocked && fit.reserveDrop,
  )
  const textless = fit.textless
  const scaledText = grid?.scaledText ?? undefined
  const titleContent = isUntitled ? <span className="sr-only">Event</span> : event.title
  // A continuation shows no time on the chip: its strip keeps only what fits of the title.
  const timeText = continuesAllDay
    ? null
    : showTimeRange
      ? timeRange
      : showStartTime
        ? displayStartTime
        : null
  // The sr-only range below already names the start time: the visible start alone is hidden from
  // the name so it is not read twice (#604).
  const startTimeOnly = !continuesAllDay && !showTimeRange && showStartTime
  const hideTime = startTimeOnly ? true : undefined
  // Under the title it sits beside the time's unbroken span, so a chip too narrow for both keeps
  // the time. On a one-line chip the two wrap away together.
  const streakContent = showStreak && (
    <InlineStreak streak={event.streak!} scaled={scaledText !== undefined} />
  )

  return (
    <div
      ref={rootRef}
      // WeekCalendarView orders a day's chips by it to place focus after a delete.
      data-piece-start={event.start}
      className={cn(
        'group relative',
        // Forced colours repaint the fill as Canvas; the edge keeps a clipped chip findable (#426).
        FORCED_COLORS_EDGE,
        eventColorVariants({ color: event.color }),
        chipRootFocusCls,
        selected && SELECTED_RING,
        className,
        // After `className`: WeekCalendarView's overlay chips pass `forced-colors:outline-0`.
        selected && SELECTED_FORCED_COLORS,
      )}
      style={custom === undefined ? style : { ...style, ...custom }}
    >
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            ref={triggerRef}
            type="button"
            className={cn(
              // A column from the top, so a tall chip's title sits at its top, not centred.
              'flex h-full w-full cursor-pointer flex-col justify-start overflow-hidden text-left',
              FOCUS_BANDS,
              HAS_HANDOFF,
              fit.reach,
              // The line height `chipFit` counts with. A line never shrinks: one that did, to make
              // room for the next, was cut.
              grid !== null && 'leading-normal [&>*]:shrink-0',
              grabCursor && onMoveStart !== undefined && !dragBlocked && 'cursor-grab',
            )}
            onClick={(e) => {
              // preventDefault also stops the Radix trigger's own open toggle, which runs after
              // this handler and skips a default-prevented event.
              const isTapSelect = tapToSelect && !open && Date.now() < tapUntilRef.current
              // One press, one click: assistive tech can click later with no pointerdown before it.
              tapUntilRef.current = 0
              if (onSelectToggle !== undefined && (e.ctrlKey || e.metaKey || isTapSelect)) {
                e.preventDefault()
                onSelectToggle(event)
                return
              }
              onClick?.(event)
            }}
            onKeyDown={(e) => {
              // Any key ends the touch gesture, so a keyboard context menu is not suppressed and
              // the click Enter or Space raises is not taken for a tap.
              longPressFiredRef.current = false
              tapUntilRef.current = 0
              if (e.key !== 'Enter' && e.key !== ' ') return
              if (onSelectToggle !== undefined && (e.ctrlKey || e.metaKey)) {
                // Default-prevented keydown never activates the button, so no click follows.
                e.preventDefault()
                onSelectToggle(event)
              }
              // Otherwise the native click the key raises reaches `onClick` once.
            }}
            onPointerMove={(e) => {
              const pending = longPressRef.current
              if (pending === null) return
              if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > LONG_PRESS_SLOP_PX) {
                cancelLongPress()
              }
            }}
            onPointerUp={() => {
              const held = longPressRef.current?.held === true
              cancelLongPress()
              if (held) {
                // Armed during this pointerup, so the guard can't see it to expire itself.
                setTimeout(selectByLongPress(), CLICK_GUARD_EXPIRY_MS)
              }
              tapUntilRef.current = Math.min(
                tapUntilRef.current,
                Date.now() + CLICK_GUARD_EXPIRY_MS,
              )
            }}
            onPointerCancel={() => {
              cancelLongPress()
              tapUntilRef.current = 0
            }}
            onContextMenu={(e) => {
              // A long press raises the browser's context menu, possibly before the select timer
              // (Android holds ~400ms); suppress it while pending or after it fired (#314).
              if (longPressRef.current !== null || longPressFiredRef.current) e.preventDefault()
            }}
            onPointerDown={(e) => {
              startLongPress(e)
              if (dragBlocked || e.button > 0) return
              const target = e.target as HTMLElement
              const resize = target.dataset.resize
              const isTouch = e.pointerType === 'touch'
              // Strips would cover a short chip, leaving a finger nothing to move it by.
              const tooShort =
                isTouch &&
                canMove &&
                e.currentTarget.getBoundingClientRect().height -
                  2 * target.getBoundingClientRect().height <
                  MIN_MOVE_BAND_PX
              if ((resize === 'start' || resize === 'end') && !tooShort) {
                // A touch press still bubbles: it may turn out to be a day swipe.
                if (!isTouch) e.stopPropagation()
                onResizeStart?.(event, resize)
              } else {
                onMoveStart?.(event, e.clientY, e.clientX, e.shiftKey)
              }
            }}
          >
            {isShort ? (
              // One line (#268): a 15-minute chip is 14px tall. The title comes first (#337): its
              // flex basis is its whole text, so the time joins the line only where the whole
              // title fits beside it; otherwise the time wraps onto a second line, which this
              // one-line box clips (it stays in the accessible name and the popover), and the
              // title, alone on its line, shrinks and ellipsizes. Flex line breaking reads the
              // same laid-out widths, so there is no threshold to drift from the text.
              // Where the chip is tall enough for a second line (#345: a larger `hourHeight`, a
              // 27-29 minute chip at the default 56, a listed chip), the row's height is the most whole lines its
              // box holds (`SHORT_LINES_CLS`), so the wrapped time shows on line two. No size
              // container: one zeroes an auto-width chip's intrinsic width. On that line the
              // time is whole or not at all (#287): it sits in a one-line box after a
              // zero-width break opportunity, so a time wider than the row wraps onto the box's
              // clipped second line instead of being cut sideways.
              // A grid chip lower than one line (15 minutes under an `hourHeight` of 50) scales
              // its text to its height, whole and small instead of cut.
              <div
                className={cn(
                  'flex h-[1lh] flex-wrap content-start items-baseline gap-x-1 overflow-hidden leading-tight',
                  isShortEvent ? SHORT_LINES_CLS : LOW_CHIP_LINES_CLS,
                  titleReserve,
                  textless,
                )}
                style={scaledText}
              >
                <span
                  className={cn(
                    'min-w-0 truncate font-semibold',
                    event.completed && 'line-through',
                  )}
                >
                  {titleContent}
                </span>
                {timeText !== null && (
                  <span
                    className={cn(
                      'h-[1lh] min-w-0 overflow-hidden',
                      scaledText === undefined && 'text-[9px]',
                    )}
                  >
                    <span aria-hidden="true">{'\u200b'}</span>
                    <span
                      className="inline-block whitespace-nowrap"
                      aria-hidden={showStreak ? undefined : hideTime}
                    >
                      {showStreak ? <span aria-hidden={hideTime}>{timeText}</span> : timeText}
                      {streakContent}
                    </span>
                  </span>
                )}
              </div>
            ) : (
              <>
                <div
                  className={cn(
                    'truncate font-semibold',
                    titleReserve,
                    event.completed && 'line-through',
                    textless,
                  )}
                >
                  {titleContent}
                </div>
                {timeText !== null && (
                  // Whole or not at all (#287): the zero-width ::before is a line tall and first
                  // on the line, so a time narrower than the chip wraps onto the clipped second.
                  <div
                    className={cn(
                      "flex h-[1lh] flex-wrap overflow-hidden text-[9px] before:h-full before:w-0 before:content-['']",
                      textless,
                    )}
                  >
                    <span className="shrink-0 whitespace-nowrap" aria-hidden={hideTime}>
                      {timeText}
                    </span>
                    {streakContent}
                  </div>
                )}
              </>
            )}
            {showSubtitle && <div className={cn('truncate text-[9px]', textless)}>{subtitle}</div>}
            {showLocation && (
              <div className={cn('truncate text-[9px]', textless)}>{event.location}</div>
            )}
            {showDescription && (
              <div
                className={cn(
                  descriptionLines === MAX_DESCRIPTION_LINES ? 'line-clamp-2' : 'line-clamp-1',
                  'text-[9px]',
                  textless,
                )}
              >
                {event.description}
              </div>
            )}
            {(continuesAllDay || !showTimeRange) && (
              <span className="sr-only">{`, ${timeRange}`}</span>
            )}
            {/* The column says the day only to the eye; the local day of this piece's start. */}
            <span className="sr-only">{`, ${startDate.toLocaleDateString('en-US', SPOKEN_DAY)}`}</span>
            {event.completed === true && <span className="sr-only">, completed</span>}
            {isLocked && <span className="sr-only">{`, ${lockedLabel}`}</span>}
            {selected && <span className="sr-only">, selected</span>}
            {!dragBlocked && onResizeStart !== undefined && (
              <>
                <div
                  data-resize="start"
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1.5 cursor-ns-resize"
                />
                <div
                  data-resize="end"
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-1.5 cursor-ns-resize"
                />
              </>
            )}
            {onEdgeHover !== undefined && (
              <div
                data-hover-edge=""
                aria-hidden="true"
                // Below the 24px cluster on a tall chip; on a shorter one it moves up to keep at
                // least 14px, so a 15-minute (14px) chip's whole right edge is reachable (#268).
                className="absolute right-0 top-[clamp(0px,calc(100%-14px),24px)] z-20 w-2 bottom-[clamp(0px,calc(100%-22px),6px)]"
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
                    onEdgeHover(rootRef.current!.getBoundingClientRect())
                  }
                }}
              />
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          ref={popoverRef}
          tabIndex={popoverTabIndex}
          aria-label={isUntitled ? 'Event' : event.title}
          className="w-72 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          side={placement.side}
          align="start"
          sideOffset={placement.sideOffset}
          collisionPadding={POPOVER_COLLISION_PADDING_PX}
          onInteractOutside={returnFocus.onInteractOutside}
          onCloseAutoFocus={returnFocus.onCloseAutoFocus}
        >
          {isEditing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSave()
              }}
            >
              <div className="space-y-2.5 px-3 py-3">
                <div>
                  <label htmlFor={`${event.id}-title`} className={labelCls}>
                    Title
                  </label>
                  <input
                    id={`${event.id}-title`}
                    // The button that opened the form is gone; the form's first field takes over.
                    // eslint-disable-next-line jsx-a11y/no-autofocus
                    autoFocus
                    required
                    className={inputCls}
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  />
                </div>

                <div>
                  <p className={labelCls} aria-hidden="true">
                    Color
                  </p>
                  <ColorSwatchPicker
                    size="sm"
                    className="mt-1"
                    value={draft.color}
                    onChange={(c) => setDraft((d) => ({ ...d, color: c }))}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div>
                    <label htmlFor={`${event.id}-start`} className={labelCls}>
                      Start
                    </label>
                    <TimeInput
                      id={`${event.id}-start`}
                      label="Start"
                      value={draft.startTime}
                      onChange={(v) => setDraft((d) => ({ ...d, startTime: v }))}
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1">
                      <label htmlFor={`${event.id}-end`} className={labelCls}>
                        End
                      </label>
                      {draft.endTime < draft.startTime && (
                        <span className="text-[10px] text-muted-foreground">+1 day</span>
                      )}
                    </div>
                    <TimeInput
                      id={`${event.id}-end`}
                      label="End"
                      value={draft.endTime}
                      onChange={(v) => setDraft((d) => ({ ...d, endTime: v }))}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor={`${event.id}-location`} className={labelCls}>
                    Location
                  </label>
                  <input
                    id={`${event.id}-location`}
                    className={inputCls}
                    value={draft.location}
                    onChange={(e) => setDraft((d) => ({ ...d, location: e.target.value }))}
                  />
                </div>

                <div>
                  <label htmlFor={`${event.id}-desc`} className={labelCls}>
                    Description
                  </label>
                  <textarea
                    id={`${event.id}-desc`}
                    rows={2}
                    className={cn(inputCls, 'resize-none')}
                    value={draft.description}
                    onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  />
                </div>
              </div>

              <div className="flex gap-2 border-t border-border px-3 py-2">
                <Button type="submit" size="sm">
                  Save
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    returnToEditRef.current = true
                    setIsEditing(false)
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <>
              <div className="border-b border-border px-3 pb-2 pt-3">
                <p className="break-words text-sm font-semibold text-foreground">{event.title}</p>
                {subtitle !== null && (
                  <p className="mt-0.5 break-words text-xs text-muted-foreground">{subtitle}</p>
                )}
              </div>
              <div className="space-y-2 px-3 py-2">
                <div className="flex items-start gap-2 text-muted-foreground">
                  <Clock className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                  {continuation === null ? (
                    <p className="text-xs">{timeRange}</p>
                  ) : (
                    <div className="text-xs">
                      <p>{CONTINUES_ALL_DAY_LINE}</p>
                      <p>{formatContinuationRange(continuation, use24h)}</p>
                    </div>
                  )}
                </div>
                {showStreak && (
                  // On the chip the streak rides the time line, which a one-line chip often
                  // wraps away (#344): the popover always shows it.
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <Flame className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                    <p className="text-xs">{`${event.streak!}-day streak`}</p>
                  </div>
                )}
                {event.location !== undefined && (
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                    <p className="min-w-0 break-words text-xs">{event.location}</p>
                  </div>
                )}
                {event.description !== undefined && (
                  <div className="flex items-start gap-2 text-muted-foreground">
                    <AlignRight className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                    <p className="min-w-0 break-words text-xs">{event.description}</p>
                  </div>
                )}
              </div>
              {/* A chip in the popover is not drawn at this one's height. */}
              <ChipDrawnHeightContext.Provider value={null}>
                {renderPopover?.(event)}
              </ChipDrawnHeightContext.Provider>
              {(onEdit !== undefined ||
                onDelete !== undefined ||
                onToggleComplete !== undefined ||
                showLock ||
                showEditActivity ||
                onDuplicate !== undefined) && (
                <div className="flex flex-wrap gap-2 border-t border-border px-3 py-2">
                  {onToggleComplete !== undefined && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 [@media(pointer:coarse)]:min-h-11"
                      onClick={() => onToggleComplete(event)}
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      {event.completed ? 'Mark incomplete' : 'Mark complete'}
                    </Button>
                  )}
                  {showLock && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 [@media(pointer:coarse)]:min-h-11"
                      onClick={() => onToggleLock!(event)}
                    >
                      {/* State icon, as on the chip's own lock button: closed when locked. */}
                      {isLocked ? (
                        <Lock className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <LockOpen className="h-3.5 w-3.5" aria-hidden />
                      )}
                      {isLocked ? unlockLabel : lockLabel}
                    </Button>
                  )}
                  {onEdit !== undefined && (
                    <Button
                      ref={(el) => {
                        if (el === null || !returnToEditRef.current) return
                        returnToEditRef.current = false
                        el.focus()
                      }}
                      variant="outline"
                      size="sm"
                      onClick={handleEditClick}
                    >
                      Edit
                    </Button>
                  )}
                  {showEditActivity && (
                    <Button variant="outline" size="sm" onClick={() => onEditActivity!(event)}>
                      Edit activity
                    </Button>
                  )}
                  {onDuplicate !== undefined && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setOpen(false)
                        onDuplicate(event)
                      }}
                    >
                      Duplicate
                    </Button>
                  )}
                  {onDelete !== undefined && (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => {
                        setOpen(false)
                        onDelete(event)
                      }}
                    >
                      Delete
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </PopoverContent>
      </Popover>
      {isLocked && (
        // Resting lock indicator (#242): a fixed chip must not look free until its popover opens.
        // With the lock wired, the cluster's own lock button shows at rest wherever the cluster
        // does (`sm` up, fine pointer, room for it), so this one covers everywhere else (#268).
        // Whether or not the lock button is wired, two width bands hide it, both read on the
        // chip's content box (chip width less 8px of padding): `LOCK_TOO_NARROW_CLS` under a 6px
        // box (a 14px chip), and `fit.lockHide` where it gives way to the title (#297,
        // `TITLE_FIT`): from a box over the claim less 4.02px up to the claim plus the lock's
        // 1rem. It also steps aside while a fine pointer reveals the cluster over the corner. A
        // chip drawn under 24px has no cluster, so outside those bands it always shows there.
        // Visual and tap-through (aria-hidden): the trigger's name carries `lockedLabel` at every
        // width, and the popover still carries the lock button.
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute right-0 top-0 flex h-4 w-4 items-center justify-center',
            LOCK_TOO_NARROW_CLS,
            fit.lockHide,
            scaledText !== undefined && 'max-h-full',
            showLock
              ? room !== undefined && cn(room.lockHide, '[@media(pointer:coarse)]:flex')
              : room?.lockStepAside,
          )}
        >
          <Lock className={cn('h-3 w-3', scaledText !== undefined && 'max-h-full')} aria-hidden />
        </span>
      )}
      {room !== undefined && (
        // Sibling of the trigger button, NOT a descendant — an interactive control (button,
        // checkbox) must never nest inside another interactive control (axe nested-interactive).
        // Absolutely positioned in the chip's top-right corner; the title's reserve above keeps
        // truncated text from running under it. No gap and no negative margins: the 24px boxes
        // sit edge to edge, so none overlaps (and partly obscures) a neighbour.
        // Fine pointer, `sm` up, on a chip with room for it beside the title (#268): every button
        // is hidden at rest and reveals on chip hover / focus-within or its own focus, except a
        // locked event's lock, which shows at rest. Never on a chip drawn under 24px.
        // Hidden below `sm` (#233): a phone day column is narrower than the cluster, which then
        // covered the trigger's top 24px, so most taps toggled complete/lock instead of opening
        // the event. There a tap anywhere opens the popover, which carries complete and lock. On
        // coarse pointers it is hidden at any width, selected or not (#233: on a tablet the
        // cluster is wider than the trigger; #268: a selected chip's 44px cluster hung over its
        // neighbours and took their taps). Touch reaches complete and lock through the popover's
        // 44px buttons. The wrapper itself takes no pointer events, so the hidden buttons' area
        // still lets taps through to the trigger; each button opts back in.
        <div
          className={cn(
            'pointer-events-none absolute right-0 top-0 z-10 hidden items-center rounded-tr-[inherit] [@media(pointer:coarse)]:hidden',
            room.show,
          )}
        >
          {onEdit !== undefined && (
            <button
              type="button"
              aria-label="Quick edit"
              className={cn(clusterButtonCls, revealCls)}
              onClick={(e) => {
                e.stopPropagation()
                setDraft(toDraft(event))
                setIsEditing(true)
                handleOpenChange(true)
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <Pencil className="h-3 w-3" aria-hidden />
            </button>
          )}
          {onDelete !== undefined && (
            <button
              type="button"
              aria-label="Quick delete"
              className={cn(clusterButtonCls, revealCls)}
              onClick={(e) => {
                e.stopPropagation()
                onDelete(event)
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <X className="h-3 w-3" aria-hidden />
            </button>
          )}
          {showCheckbox && (
            <button
              type="button"
              role="checkbox"
              aria-checked={event.completed === true}
              aria-label={event.completed === true ? 'Mark incomplete' : 'Mark complete'}
              className={cn(clusterButtonCls, revealCls)}
              onClick={(e) => {
                e.stopPropagation()
                onToggleComplete!(event)
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {event.completed === true ? (
                <CircleCheck className="h-3 w-3" aria-hidden />
              ) : (
                <span
                  className="block h-2.5 w-2.5 rounded-full border-[1.5px] border-current"
                  aria-hidden
                />
              )}
            </button>
          )}
          {showLock && (
            // An action button named for what a press does, not a toggle: aria-pressed on top of a
            // state-dependent name made screen readers announce the state twice (#212).
            <button
              type="button"
              aria-label={isLocked ? unlockLabel : lockLabel}
              className={cn(clusterButtonCls, !isLocked && revealCls)}
              onClick={(e) => {
                e.stopPropagation()
                onToggleLock!(event)
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {isLocked ? (
                <Lock className="h-3 w-3" aria-hidden />
              ) : (
                // Dimmed on a named colour; a custom colour may sit right at 4.5:1 with its text,
                // so its icon keeps full strength.
                <LockOpen
                  className={cn('h-3 w-3', custom === undefined && 'opacity-70')}
                  aria-hidden
                />
              )}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
