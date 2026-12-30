import * as React from 'react'
import { customColorStyle } from '@/lib/color'
import { FOCUS_BANDS, FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { lastLocalDay, localDayStart } from '@/lib/day-span'
import { shiftWallClock } from '@/lib/wall-clock'
import {
  eventColorVariants,
  useEventSelection,
  type CalendarEvent,
  type ConfirmLockedChange,
  type EventSelectionContext,
} from '@/components/ui/calendar-event-chip'
import { armClickGuard } from '@/components/ui/calendar-event-chip/click-guard'
import {
  escapeInScope,
  gateLockedChange,
  patchEvent,
} from '@/components/ui/calendar-event-chip/selection'

export type { LockedChangeContext } from '@/components/ui/calendar-event-chip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const DAYS_PER_WEEK = 7
const MIN_WEEKS = 5
const DEFAULT_MAX_EVENTS = 3
const LONG_PRESS_MS = 500
/** Pointer travel (px) that turns a held touch into a scroll/drag instead of a long press. */
const LONG_PRESS_SLOP_PX = 8
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/** Context handed to the `renderMorePopover` slot. Versioned API: presets consume the same ctx. */
export interface MonthMoreContext {
  /** The day (local midnight) whose overflow popover is open. */
  readonly date: Date
  /** Every event covering that day (not only the hidden ones), all-day first, then by start. */
  readonly events: readonly CalendarEvent[]
}

export interface MonthCalendarViewProps {
  /** Any day inside the month to display. The view is controlled: the app owns title and nav. */
  readonly date: Date
  /**
   * Timed and all-day events. An event spanning several days renders on each local day it covers
   * (an end at exactly local midnight is exclusive). Deprecated recurrence fields are ignored.
   * Local optimistic state re-seeds whenever this array's identity changes, so pass a stable
   * (memoized or state-held) array and update it from the `onEvent*` callbacks.
   */
  readonly events: readonly CalendarEvent[]
  /** First weekday column: `0` Sunday (default) or `1` Monday. */
  readonly weekStartsOn?: 0 | 1
  /** Pills shown per day before the rest collapse into "+N more". Default 3. */
  readonly maxEventsPerDay?: number
  /** Show times as 24-hour `HH:MM` instead of `9am`. Default `false`. */
  readonly use24h?: boolean
  /** Fires with the day (local midnight) when a day number or empty cell space is clicked. */
  readonly onDayClick?: (date: Date) => void
  /** Fires when a pill (or a row in the default more-popover) is clicked and not selecting. */
  readonly onEventClick?: (event: CalendarEvent) => void
  /** Replaces the more-popover's content. Receives {@link MonthMoreContext}. */
  readonly renderMorePopover?: (ctx: MonthMoreContext) => React.ReactNode
  /** Controlled selected event ids. */
  readonly selectedEventIds?: readonly string[]
  /** Initial selected ids when uncontrolled. */
  readonly defaultSelectedEventIds?: readonly string[]
  /** Fires with the next id list whenever the selection changes. */
  readonly onSelectedEventIdsChange?: (ids: readonly string[]) => void
  /** Rendered above the grid in a `role="toolbar"` while a current event is selected. */
  readonly selectionToolbar?: (ctx: EventSelectionContext) => React.ReactNode
  /** Fires once per selected event moved by `moveByDays`, with the shifted event. */
  readonly onEventMove?: (event: CalendarEvent) => void
  /** Fires once per selected event removed by `deleteSelected`. */
  readonly onEventDelete?: (event: CalendarEvent) => void
  /** Fires once per selected event patched by `editSelected`, with the patched event. */
  readonly onEventEdit?: (event: CalendarEvent) => void
  /**
   * Asked before a toolbar action (`moveByDays` → `'move'`, `deleteSelected` → `'delete'`,
   * `editSelected` → `'edit'`, a patch that only flips `locked` included) touches locked events,
   * with just those events. `true` (or a promise resolving `true`) acts on every selected event;
   * `false` only on the unlocked ones. An async answer is awaited with no optimistic change. Never
   * called for a selection without locked events. Absent: locked events are always skipped. A
   * throw or a rejected promise counts as `false`, and the error is rethrown asynchronously (so it
   * reaches `window` error reporting); return `false` to decline without an error.
   */
  readonly confirmLockedChange?: ConfirmLockedChange
  /** Root `aria-label`. Default "Month calendar". */
  readonly 'aria-label'?: string
  readonly className?: string
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function fullDate(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

function formatTime(d: Date, use24h: boolean): string {
  const h = d.getHours()
  const mm = d.getMinutes().toString().padStart(2, '0')
  if (use24h) return `${h.toString().padStart(2, '0')}:${mm}`
  const period = h < 12 ? 'am' : 'pm'
  const h12 = h % 12 || 12
  return mm === '00' ? `${h12}${period}` : `${h12}:${mm}${period}`
}

function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  const allDay = Number(Boolean(b.allDay)) - Number(Boolean(a.allDay))
  if (allDay !== 0) return allDay
  const diff = new Date(a.start).getTime() - new Date(b.start).getTime()
  if (diff !== 0) return diff
  return a.id.localeCompare(b.id)
}

/**
 * A pill's focus ring (#295), the same two inset bands as a calendar chip's (#288): 1px of `--ring`
 * at its edge, which reaches 3:1 on the page, then 2px of the text colour, which reaches 4.5:1 on
 * the fill, named or `colorHex` (#277). `--ring` alone measured 1.2-2.5:1 against named fills. A
 * shadow utility, so Tailwind layers it beside the selected ring (outside the box). Forced colours
 * drop box-shadows and repaint the bands' transparent outline instead (#293), inside the pill.
 */
const PILL_FOCUS_CLS = FOCUS_BANDS
// Forced colours drop the selected ring. As on a selected chip (`SELECTED_FORCED_COLORS`), the
// outline stays the selection, 1px outside the pill, and focus thickens the inside edge instead: a
// 2px border, taking its width from the padding.
const SELECTED_PILL_FORCED =
  'forced-colors:outline-2 forced-colors:outline-offset-1 forced-colors:outline-[color:Highlight] forced-colors:focus-visible:outline-offset-1 forced-colors:focus-visible:outline-[color:Highlight] forced-colors:focus-visible:border-2 forced-colors:focus-visible:border-[color:CanvasText] forced-colors:focus-visible:px-0.5'

interface EventPillProps {
  readonly event: CalendarEvent
  readonly use24h: boolean
  readonly selected: boolean
  readonly onActivate: (event: CalendarEvent, additive: boolean) => void
  readonly onLongPress: (event: CalendarEvent) => void
}

function EventPill({
  event,
  use24h,
  selected,
  onActivate,
  onLongPress,
}: EventPillProps): React.JSX.Element {
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const origin = React.useRef<{ x: number; y: number } | null>(null)
  // Swallows the click that ends a long press, wherever it lands (#309): the selection toolbar
  // mounting shifts the grid, so the release can hit another pill or a cell.
  const disarmClickGuard = React.useRef<(() => void) | null>(null)
  // Set when a touch long press fired: the browser's context menu must not open (#310).
  // Cleared by the next pointerdown and any key, so a keyboard context menu still works.
  const longPressFired = React.useRef(false)

  const cancel = (): void => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    origin.current = null
  }
  React.useEffect(
    () => () => {
      cancel()
      disarmClickGuard.current?.()
    },
    [],
  )

  return (
    <button
      type="button"
      className={cn(
        eventColorVariants({ color: event.color }),
        'flex min-h-6 w-full min-w-0 items-center text-left',
        PILL_FOCUS_CLS,
        selected && ['ring-2 ring-ring ring-offset-1 ring-offset-background', SELECTED_PILL_FORCED],
      )}
      style={customColorStyle(event.colorHex)}
      onKeyDown={(e) => {
        longPressFired.current = false
        if ((e.key === 'Enter' || e.key === ' ') && (e.ctrlKey || e.metaKey)) {
          // As on a week chip: preventing it also stops the click the key would raise.
          e.preventDefault()
          if (!e.repeat) onActivate(event, true)
        }
      }}
      onContextMenu={(e) => {
        // Also while the press is pending: Android can raise it before the timer (#314).
        if (timer.current !== null || longPressFired.current) e.preventDefault()
      }}
      onPointerDown={(e) => {
        longPressFired.current = false
        if (e.pointerType !== 'touch') return
        origin.current = { x: e.clientX, y: e.clientY }
        const doc = e.currentTarget.ownerDocument
        timer.current = setTimeout(() => {
          timer.current = null
          longPressFired.current = true
          disarmClickGuard.current?.()
          disarmClickGuard.current = armClickGuard(doc)
          onLongPress(event)
        }, LONG_PRESS_MS)
      }}
      onPointerMove={(e) => {
        if (origin.current === null) return
        const dist = Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y)
        if (dist > LONG_PRESS_SLOP_PX) cancel()
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onClick={(e) => {
        e.stopPropagation()
        onActivate(event, e.ctrlKey || e.metaKey)
      }}
    >
      <span className="truncate">
        {event.allDay ? null : (
          <span className="max-sm:sr-only">{formatTime(new Date(event.start), use24h)} </span>
        )}
        {event.title}
        {selected ? <span className="sr-only">, selected</span> : null}
      </span>
    </button>
  )
}

/**
 * Google-Calendar-style month grid. Controlled by `date`; the app renders the title, prev/next and
 * view switcher. Day membership is always derived from parsed `Date` local getters.
 *
 * Selection (Ctrl/Cmd+click, Ctrl/Cmd+Enter or Space, long-press on touch, plain click while a selection exists) feeds the
 * `selectionToolbar` slot; its actions update local optimistic state and fan out to
 * `onEventMove` / `onEventDelete` / `onEventEdit`. Locked events are skipped unless
 * `confirmLockedChange` approves the change.
 */
export const MonthCalendarView = React.forwardRef<HTMLDivElement, MonthCalendarViewProps>(
  function MonthCalendarView(
    {
      date,
      events,
      weekStartsOn = 0,
      maxEventsPerDay = DEFAULT_MAX_EVENTS,
      use24h = false,
      onDayClick,
      onEventClick,
      renderMorePopover,
      selectedEventIds,
      defaultSelectedEventIds,
      onSelectedEventIdsChange,
      selectionToolbar,
      onEventMove,
      onEventDelete,
      onEventEdit,
      confirmLockedChange,
      'aria-label': ariaLabel = 'Month calendar',
      className,
    },
    ref,
  ) {
    const [localEvents, setLocalEvents] = React.useState<readonly CalendarEvent[]>(events)
    const [seededFrom, setSeededFrom] = React.useState(events)
    if (seededFrom !== events) {
      setSeededFrom(events)
      setLocalEvents(events)
    }
    const [openMoreKey, setOpenMoreKey] = React.useState<string | null>(null)

    const selection = useEventSelection({
      selectedIds: selectedEventIds,
      defaultSelectedIds: defaultSelectedEventIds,
      onChange: onSelectedEventIdsChange,
    })
    const { clear, toggle, ids } = selection
    const rootRef = React.useRef<HTMLDivElement | null>(null)
    React.useImperativeHandle(ref, () => rootRef.current!, [])
    const hasSelection = ids.length > 0

    React.useEffect(() => {
      const onKey = (e: KeyboardEvent): void => {
        if (
          e.key === 'Escape' &&
          !e.defaultPrevented &&
          hasSelection &&
          escapeInScope(rootRef.current, e.target)
        ) {
          clear()
        }
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }, [clear, hasSelection])

    const year = date.getFullYear()
    const month = date.getMonth()
    const offset =
      (new Date(year, month, 1).getDay() - weekStartsOn + DAYS_PER_WEEK) % DAYS_PER_WEEK
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const weekCount = Math.max(MIN_WEEKS, Math.ceil((offset + daysInMonth) / DAYS_PER_WEEK))
    const gridDays = Array.from(
      { length: weekCount * DAYS_PER_WEEK },
      (_, i) => new Date(year, month, 1 - offset + i),
    )
    const gridStart = gridDays[0]
    const gridEnd = gridDays[gridDays.length - 1]
    const todayKey = dayKey(new Date())

    const byDay = new Map<string, CalendarEvent[]>()
    for (const event of [...localEvents].sort(compareEvents)) {
      const start = new Date(event.start)
      const end = new Date(event.end)
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue
      const last = lastLocalDay(start, end)
      const first = localDayStart(start)
      const from = first < gridStart ? gridStart : first
      const to = last > gridEnd ? gridEnd : last
      for (
        let d = new Date(from);
        d <= to;
        d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
      ) {
        const key = dayKey(d)
        byDay.set(key, [...(byDay.get(key) ?? []), event])
      }
    }

    const selectedEvents = ids
      .map((id) => localEvents.find((e) => e.id === id))
      .filter((e): e is CalendarEvent => e !== undefined)
    // By event, not by id: a deleted event's id can outlive it in `ids`.
    const hasSelectedEvents = selectedEvents.length > 0

    // Patch `fn` over the selected events the locked-change gate allows, then report each one.
    const updateSelected = (
      action: 'move' | 'edit',
      fn: (e: CalendarEvent) => CalendarEvent,
      report: ((e: CalendarEvent) => void) | undefined,
    ): void => {
      gateLockedChange(confirmLockedChange, action, selectedEvents, (allowed) => {
        const chosen = new Set(allowed.map((e) => e.id))
        setLocalEvents((prev) => prev.map((e) => (chosen.has(e.id) ? fn(e) : e)))
        for (const e of allowed) report?.(fn(e))
      })
    }

    const toolbarCtx: EventSelectionContext = {
      selectedEvents,
      clear,
      moveByDays: (days) => {
        updateSelected(
          'move',
          (e) => ({
            ...e,
            start: shiftWallClock(e.start, days, 0, e.allDay === true),
            end: shiftWallClock(e.end, days, 0, e.allDay === true),
          }),
          onEventMove,
        )
      },
      deleteSelected: () => {
        gateLockedChange(confirmLockedChange, 'delete', selectedEvents, (allowed) => {
          const chosen = new Set(allowed.map((e) => e.id))
          setLocalEvents((prev) => prev.filter((e) => !chosen.has(e.id)))
          for (const e of allowed) onEventDelete?.(e)
          clear()
        })
      },
      editSelected: (patch) => {
        updateSelected('edit', (e) => patchEvent(e, patch), onEventEdit)
      },
    }

    const activate = (event: CalendarEvent, additive: boolean): void => {
      if (additive || hasSelectedEvents) toggle(event.id)
      else onEventClick?.(event)
    }

    const weekdayLabels = Array.from(
      { length: DAYS_PER_WEEK },
      (_, i) => WEEKDAY_SHORT[(i + weekStartsOn) % DAYS_PER_WEEK],
    )

    const renderPill = (event: CalendarEvent, keyPrefix: string): React.JSX.Element => (
      <EventPill
        key={`${keyPrefix}${event.id}`}
        event={event}
        use24h={use24h}
        selected={selection.isSelected(event.id)}
        onActivate={activate}
        onLongPress={(e) => toggle(e.id)}
      />
    )

    return (
      <div
        ref={rootRef}
        role="region"
        aria-label={ariaLabel}
        className={cn('relative flex w-full min-w-0 flex-col gap-2', className)}
      >
        {hasSelectedEvents && selectionToolbar ? (
          <div role="toolbar" aria-label="Selected events" className="flex flex-wrap gap-2">
            {selectionToolbar(toolbarCtx)}
          </div>
        ) : null}
        <div role="grid" className="min-w-0 overflow-hidden rounded-lg border border-border">
          <div role="row" className="grid grid-cols-7 border-b border-border bg-background">
            {weekdayLabels.map((label) => (
              <div
                key={label}
                role="columnheader"
                className="min-w-0 truncate px-1 py-1 text-center text-xs font-medium text-muted-foreground"
              >
                {label}
              </div>
            ))}
          </div>
          {Array.from({ length: weekCount }, (_, w) => (
            <div key={w} role="row" className="grid grid-cols-7">
              {gridDays.slice(w * DAYS_PER_WEEK, (w + 1) * DAYS_PER_WEEK).map((day) => {
                const key = dayKey(day)
                const dayEvents = byDay.get(key) ?? []
                const shown = dayEvents.slice(0, maxEventsPerDay)
                const hidden = dayEvents.length - shown.length
                const outside = day.getMonth() !== month
                const label = fullDate(day)
                return (
                  // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- the day-number button is the keyboard path
                  <div
                    key={key}
                    role="gridcell"
                    data-outside-month={outside ? 'true' : undefined}
                    className={cn(
                      'flex min-h-28 min-w-0 flex-col gap-0.5 border-b border-r border-border p-0.5',
                      outside ? 'bg-muted text-muted-foreground' : 'bg-background',
                    )}
                    onClick={() => {
                      if (hasSelectedEvents) clear()
                      else onDayClick?.(localDayStart(day))
                    }}
                  >
                    <button
                      type="button"
                      aria-label={label}
                      aria-current={key === todayKey ? 'date' : undefined}
                      className={cn(
                        'flex size-6 max-w-full shrink-0 items-center justify-center self-start rounded-full text-xs',
                        key === todayKey
                          ? `bg-primary font-semibold text-primary-foreground forced-colors:border-2 forced-colors:border-[color:CanvasText] forced-colors:focus-visible:outline-offset-0 forced-colors:focus-visible:outline-[color:Highlight] ${FOCUS_BANDS}`
                          : cn(
                              FOCUS_OUTLINE,
                              'focus-visible:ring-2 focus-visible:ring-ring',
                              outside ? 'text-muted-foreground' : 'text-foreground',
                            ),
                      )}
                      onClick={(e) => {
                        e.stopPropagation()
                        onDayClick?.(localDayStart(day))
                      }}
                    >
                      {day.getDate()}
                    </button>
                    {shown.map((event) => renderPill(event, `${key}:`))}
                    {hidden > 0 ? (
                      <Popover
                        open={openMoreKey === key}
                        onOpenChange={(open) => setOpenMoreKey(open ? key : null)}
                      >
                        <PopoverTrigger asChild>
                          <button
                            type="button"
                            aria-label={`${hidden} more ${hidden === 1 ? 'event' : 'events'} on ${label}`}
                            className={`min-h-6 w-full min-w-0 truncate rounded px-1 text-left text-xs font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            +{hidden} more
                          </button>
                        </PopoverTrigger>
                        <PopoverContent
                          role="dialog"
                          aria-label={label}
                          className="flex w-64 max-w-[calc(100vw-1rem)] flex-col gap-1 p-2"
                        >
                          {renderMorePopover ? (
                            renderMorePopover({ date: localDayStart(day), events: dayEvents })
                          ) : (
                            <>
                              <p className="px-1 text-sm font-medium text-foreground">{label}</p>
                              {dayEvents.map((event) => (
                                <button
                                  key={event.id}
                                  type="button"
                                  className={cn(
                                    eventColorVariants({ color: event.color }),
                                    'flex min-h-6 w-full items-center text-left',
                                    PILL_FOCUS_CLS,
                                  )}
                                  style={customColorStyle(event.colorHex)}
                                  onClick={() => {
                                    setOpenMoreKey(null)
                                    onEventClick?.(event)
                                  }}
                                >
                                  <span className="truncate">
                                    {event.allDay
                                      ? null
                                      : `${formatTime(new Date(event.start), use24h)} `}
                                    {event.title}
                                  </span>
                                </button>
                              ))}
                            </>
                          )}
                        </PopoverContent>
                      </Popover>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    )
  },
)
