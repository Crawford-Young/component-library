import * as React from 'react'
import { Clock, Moon } from 'lucide-react'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { ChipListPopover, type ListedChipProps } from './chip-list-popover'
import { DAY_NAMES } from '@/lib/day-names'
import { drawnSpan, wallClockSpan, type MinuteWindow } from './overlap'

/** Which edge of a fixed window a day's hidden events fall past (#371). */
export type HiddenSide = 'before' | 'after'

/** A day's events a fixed window leaves undrawn, by the edge they fall past, in start order. */
export type HiddenEvents = Readonly<Record<HiddenSide, readonly CalendarEvent[]>>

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

// The words drop to sr-only where the day column is too narrow for them beside the count; the
// accessible name never changes. Each width holds the icon, a two-digit count and the words at
// 10px, measured in DejaVu Sans (a wide fallback): 100px "88 while asleep", 105px "88 outside hours".
const WORDS_HIDE = {
  asleep: '[@container(max-width:6.5rem)]:sr-only',
  outside: '[@container(max-width:6.75rem)]:sr-only',
} as const

/**
 * Light `--item-hover` is `--muted` itself, the marker's resting fill, so light hovers to the next
 * step, `--border` (#442); dark keeps `--item-hover`. Only where the pointer can hover, so a
 * tapped marker does not keep the darker fill (Tailwind 3 emits `:hover` ungated).
 */
const MARKER_HOVER =
  '[@media(hover:hover)]:hover:bg-border dark:[@media(hover:hover)]:hover:bg-item-hover'

interface MarkerProps {
  readonly side: HiddenSide
  readonly day: Date
  readonly edge: string
  readonly asleep: boolean
  readonly events: readonly CalendarEvent[]
  readonly chipActions: (event: CalendarEvent) => ListedChipProps
  /** Each listed piece's key (#466). */
  readonly pieceKey: (event: CalendarEvent) => string
  /** Focuses this marker's day header, where focus goes when the marker leaves with its list open. */
  readonly focusDay: () => void
}

function SleepZoneMarker({
  side,
  day,
  edge,
  asleep,
  events,
  chipActions,
  pieceKey,
  focusDay,
}: MarkerProps): React.JSX.Element {
  const n = events.length
  const dayName = `${DAY_NAMES[day.getDay()]} ${day.getDate()}`
  const Icon = asleep ? Moon : Clock
  return (
    <ChipListPopover
      trigger={
        <button
          type="button"
          className={cn(
            'flex min-h-6 w-full items-center justify-center gap-1 rounded-sm border border-transparent bg-muted px-1 text-[10px] font-medium text-foreground [@media(pointer:coarse)]:min-h-11',
            MARKER_HOVER,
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
      }
      heading={`${dayName}, ${side} ${edge}`}
      side={side === 'before' ? 'bottom' : 'top'}
      events={events}
      chipActions={chipActions}
      pieceKey={pieceKey}
      focusDay={focusDay}
    />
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
  /** Each listed piece's key (#466). */
  readonly pieceKey: (event: CalendarEvent) => string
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
  pieceKey,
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
                pieceKey={pieceKey}
                focusDay={() => focusDay(i)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
