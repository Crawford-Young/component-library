import * as React from 'react'
import { Clock, Moon } from 'lucide-react'
import {
  CalendarEventChip,
  type CalendarEvent,
  type CalendarEventChipProps,
} from '@/components/ui/calendar-event-chip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { drawnSpan, wallClockSpan, type MinuteWindow } from './overlap'

/** Which edge of a fixed window a day's hidden events fall past (#371). */
export type HiddenSide = 'before' | 'after'

/** A day's events a fixed window leaves undrawn, by the edge they fall past, in start order. */
export type HiddenEvents = Readonly<Record<HiddenSide, readonly CalendarEvent[]>>

/** The chip props a grid chip and a listed hidden chip share: selection and popover actions. */
export type ListedChipProps = Pick<
  CalendarEventChipProps,
  | 'use24h'
  | 'selected'
  | 'onSelectToggle'
  | 'onClick'
  | 'onEdit'
  | 'onDelete'
  | 'onToggleComplete'
  | 'lockLabel'
  | 'unlockLabel'
  | 'onToggleLock'
  | 'onEditActivity'
  | 'onDuplicate'
  | 'renderPopover'
>

/**
 * The events of one day that `drawnSpan` leaves out of `window`: those starting at or after its
 * end fall past it, the rest (ending at or before its start) before it.
 */
export function hiddenOutsideWindow(
  events: readonly CalendarEvent[],
  window: MinuteWindow,
): HiddenEvents {
  const before: CalendarEvent[] = []
  const after: CalendarEvent[] = []
  for (const event of events) {
    const from = new Date(event.start)
    const to = new Date(event.end)
    if (drawnSpan(from, to, window) !== null) continue
    if (wallClockSpan(from, to).start >= window.end) after.push(event)
    else before.push(event)
  }
  const byStart = (a: CalendarEvent, b: CalendarEvent): number =>
    new Date(a.start).getTime() - new Date(b.start).getTime()
  return { before: before.sort(byStart), after: after.sort(byStart) }
}

/** The sleep settings that say which hours are asleep, as `WeekCalendarView` takes them. */
export interface SleepSettings {
  /** A `dayWindows` set is in use: beyond its union every day is asleep. */
  readonly dayWindows: boolean
  readonly sleepStart?: number
  readonly sleepEnd?: number
}

/**
 * Whether each side of the window `firstHour`..`endHour` is sleep: always beyond a `dayWindows`
 * union (every day's own window lies inside it); with `sleepStart` / `sleepEnd`, a side the sleep
 * band reaches; otherwise neither, and hidden events are only outside the hours shown.
 */
export function asleepSides(
  firstHour: number,
  endHour: number,
  sleep: SleepSettings,
): Readonly<Record<HiddenSide, boolean>> {
  if (sleep.dayWindows) return { before: true, after: true }
  const { sleepStart, sleepEnd } = sleep
  if (sleepStart === undefined || sleepEnd === undefined) return { before: false, after: false }
  return { before: sleepEnd >= firstHour, after: sleepStart <= endHour }
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// The words drop to sr-only where the day column is too narrow for them beside the count; the
// accessible name never changes. Each width holds the icon, a two-digit count and the words at
// 10px, measured in DejaVu Sans (a wide fallback): 100px "88 while asleep", 105px "88 outside hours".
const WORDS_HIDE = {
  asleep: '[@container(max-width:6.5rem)]:sr-only',
  outside: '[@container(max-width:6.75rem)]:sr-only',
} as const

// A listed chip is a plain row: no drag, so no resize strips, and a 24px (44px coarse) target.
const LISTED_CHIP_CLS =
  '[&>button]:min-h-6 [@media(pointer:coarse)]:[&>button]:min-h-11 [&_[data-resize]]:hidden'
const LISTED_CHIP_STYLE: React.CSSProperties = {}

interface MarkerProps {
  readonly side: HiddenSide
  readonly day: Date
  readonly edge: string
  readonly asleep: boolean
  readonly events: readonly CalendarEvent[]
  readonly chipActions: (event: CalendarEvent) => ListedChipProps
  /** Focuses this marker's day header, where focus goes when the marker leaves with its list open. */
  readonly focusDay: () => void
}

/** Focus fell to the page: its element was removed (a deleted chip, an unmounted list). */
function focusLost(): boolean {
  return document.activeElement === document.body
}

function SleepZoneMarker({
  side,
  day,
  edge,
  asleep,
  events,
  chipActions,
  focusDay,
}: MarkerProps): React.JSX.Element {
  const headingId = React.useId()
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const n = events.length
  // A listed event deleted or moved into the window takes its chip, and the focus on it, away:
  // the list (still open, a focusable dialog) takes the focus back.
  React.useEffect(() => {
    if (focusLost()) contentRef.current?.focus()
  }, [n])
  const dayName = `${DAY_NAMES[day.getDay()]} ${day.getDate()}`
  const Icon = asleep ? Moon : Clock
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          ref={triggerRef}
          type="button"
          className={cn(
            'flex min-h-6 w-full items-center justify-center gap-1 rounded-sm border border-transparent bg-muted px-1 text-[10px] font-medium text-foreground hover:bg-item-hover [@media(pointer:coarse)]:min-h-11',
            FOCUS_OUTLINE,
            'focus-visible:ring-2 focus-visible:ring-ring',
          )}
        >
          <Icon aria-hidden className="size-3 shrink-0" />
          {/* No aria-label: the name is this text, and the sr-only part only follows the shown words,
              so the name starts with exactly what is shown (WCAG 2.5.3, "2 while asleep before …").
              No sr-only part starts with punctuation: a browser joins it to the text before with a
              space. */}
          <span className="whitespace-nowrap">
            {n}
            <span className={asleep ? WORDS_HIDE.asleep : WORDS_HIDE.outside}>
              {asleep ? ' while asleep' : ' outside hours'}
            </span>
            <span className="sr-only">{` ${side} ${edge} on ${dayName}`}</span>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        aria-labelledby={headingId}
        onCloseAutoFocus={(e) => {
          // The marker left with its list open (its day's last hidden event deleted or moved into
          // the window): there is no trigger to return to, so the day's header takes the focus.
          if (triggerRef.current === null && focusLost()) {
            e.preventDefault()
            focusDay()
          }
        }}
        side={side === 'before' ? 'bottom' : 'top'}
        align="start"
        collisionPadding={8}
        className="w-64 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-2"
      >
        <p id={headingId} className="mb-1.5 px-1 text-xs font-semibold text-foreground">
          {`${dayName}, ${side} ${edge}`}
        </p>
        <ul className="space-y-1">
          {events.map((event) => (
            <li key={event.id}>
              <CalendarEventChip
                event={event}
                style={LISTED_CHIP_STYLE}
                expanded
                className={LISTED_CHIP_CLS}
                {...chipActions(event)}
              />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

export interface SleepZoneRowProps {
  readonly side: HiddenSide
  readonly days: readonly Date[]
  /** Each shown day's hidden events, in column order. */
  readonly hidden: readonly HiddenEvents[]
  /** The window edge as the hour gutter writes it, e.g. "9am". */
  readonly edge: string
  readonly asleep: boolean
  readonly gridTemplateColumns: string
  readonly chipActions: (event: CalendarEvent) => ListedChipProps
  /** Focuses the header of the day at this column index. */
  readonly focusDay: (dayIndex: number) => void
}

/**
 * A row of markers at one edge of a fixed window (#371), in the hour grid's columns: "N while
 * asleep" (or "N outside hours") on each day with events past that edge, opening a list of them as
 * chips. Nothing when no day has any. Kept outside the hour grid, so it never takes a drag.
 */
export function SleepZoneRow({
  side,
  days,
  hidden,
  edge,
  asleep,
  gridTemplateColumns,
  chipActions,
  focusDay,
}: SleepZoneRowProps): React.JSX.Element | null {
  if (hidden.every((h) => h[side].length === 0)) return null
  return (
    <div
      data-sleep-zone-row={side}
      className={cn('grid', side === 'before' && 'border-b')}
      style={{ gridTemplateColumns }}
    >
      <div className="border-r" aria-hidden />
      {days.map((day, i) => {
        const events = hidden[i]![side]
        return (
          <div key={i} className="border-r p-0.5 last:border-r-0 [container-type:inline-size]">
            {events.length > 0 && (
              <SleepZoneMarker
                side={side}
                day={day}
                edge={edge}
                asleep={asleep}
                events={events}
                chipActions={chipActions}
                focusDay={() => focusDay(i)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
