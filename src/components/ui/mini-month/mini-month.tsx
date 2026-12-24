import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FOCUS_BANDS } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { MINI_MONTH_SIZE, type MiniMonthSize } from './mini-month-size'

const DAYS_PER_WEEK = 7
const WEEKS_SHOWN = 6
const GRID_DAYS = DAYS_PER_WEEK * WEEKS_SHOWN
const ARROW_STEP: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -DAYS_PER_WEEK,
  ArrowDown: DAYS_PER_WEEK,
}

/**
 * What a `renderHeader` slot receives (versioned API). The displayed month is separate from the
 * selected `value`: nothing here reports to `onValueChange`, only a day pick does. The default
 * header and `MiniMonthSelectHeader` are built from exactly this one object.
 */
export interface MiniMonthHeaderContext {
  /** First day of the month the grid shows (local midnight). */
  readonly displayed: Date
  /** The shown month as text, e.g. "December 2026". */
  readonly label: string
  /** The picker's size, for sizing the header's controls to match the grid. */
  readonly size: MiniMonthSize
  /** Shows another month (`month` is 0-11; overflow rolls into the next or previous year). */
  readonly showMonth: (year: number, month: number) => void
  /** Shows the month before the displayed one. */
  readonly showPreviousMonth: () => void
  /** Shows the month after the displayed one. */
  readonly showNextMonth: () => void
}

export interface MiniMonthRange {
  /** First highlighted local day (inclusive). */
  readonly start: Date
  /** Last highlighted local day (inclusive). */
  readonly end: Date
}

export interface MiniMonthProps extends Omit<
  React.ComponentPropsWithoutRef<'div'>,
  'defaultValue' | 'onChange'
> {
  /** The selected day (local calendar day; the time of day is ignored). */
  readonly value: Date
  /** Called with local midnight of the picked day. Picking an outside-month day also switches month. */
  readonly onValueChange: (date: Date) => void
  /** Inclusive local days softly highlighted, e.g. the range the calendar currently shows. */
  readonly highlightRange?: MiniMonthRange
  /** Days that get a small dot (e.g. days with events); the time of day is ignored. */
  readonly markedDates?: readonly Date[]
  /** First weekday column: 0 = Sunday (default), 1 = Monday. */
  readonly weekStartsOn?: 0 | 1
  /** `'touch'` makes every control 44px (grid cells, weekday cells, month arrows). Default `'default'` (32px). */
  readonly size?: MiniMonthSize
  /**
   * Replaces the header row (month arrows and label). Build it from the context, e.g. month and
   * year selects. The month is then announced from a visually hidden live region, since the slot
   * may not show it as text.
   */
  readonly renderHeader?: (ctx: MiniMonthHeaderContext) => React.ReactNode
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/**
 * Local midnight of the given day. `new Date(y, m, d)` maps years 0-99 to 19xx; `setFullYear`
 * does not, so every date here is built this way.
 */
function makeDate(year: number, month: number, day: number): Date {
  const date = new Date(0)
  date.setFullYear(year, month, day)
  date.setHours(0, 0, 0, 0)
  return date
}

function localDayStart(d: Date): Date {
  return makeDate(d.getFullYear(), d.getMonth(), d.getDate())
}

function monthStart(d: Date): Date {
  return makeDate(d.getFullYear(), d.getMonth(), 1)
}

/** The day `count` months from `d`, the day-of-month clamped to the target month's length. */
function addMonths(d: Date, count: number): Date {
  const target = makeDate(d.getFullYear(), d.getMonth() + count, 1)
  const lastDay = makeDate(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  return makeDate(target.getFullYear(), target.getMonth(), Math.min(d.getDate(), lastDay))
}

function addDays(d: Date, n: number): Date {
  return makeDate(d.getFullYear(), d.getMonth(), d.getDate() + n)
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const dayNameFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})
const weekdayLong = new Intl.DateTimeFormat('en-US', { weekday: 'long' })
const weekdayNarrow = new Intl.DateTimeFormat('en-US', { weekday: 'narrow' })

/** The header used when no `renderHeader` is given, built from the same context a slot gets. */
function DefaultHeader({
  label,
  size,
  showPreviousMonth,
  showNextMonth,
}: MiniMonthHeaderContext): React.JSX.Element {
  const step = `inline-flex ${MINI_MONTH_SIZE[size].step} items-center justify-center rounded-md hover:bg-muted ${FOCUS_BANDS}`
  return (
    <div className="mb-2 flex items-center justify-between">
      <button
        type="button"
        aria-label="Previous month"
        onClick={showPreviousMonth}
        className={step}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>
      <div aria-live="polite" className="text-sm font-medium">
        {label}
      </div>
      <button type="button" aria-label="Next month" onClick={showNextMonth} className={step}>
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}

/** Compact month grid date picker for sidebars. Local-day semantics throughout. */
export const MiniMonth = React.forwardRef<HTMLDivElement, MiniMonthProps>(
  (
    {
      value,
      onValueChange,
      highlightRange,
      markedDates,
      weekStartsOn = 0,
      size = 'default',
      renderHeader,
      className,
      ...props
    },
    ref,
  ) => {
    const sz = MINI_MONTH_SIZE[size]
    const rootRef = React.useRef<HTMLDivElement | null>(null)
    const setRefs = React.useCallback(
      (node: HTMLDivElement | null) => {
        rootRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      },
      [ref],
    )

    const [displayed, setDisplayed] = React.useState(() => monthStart(value))
    const [seenValueMonth, setSeenValueMonth] = React.useState(() => monthStart(value).getTime())
    const [focused, setFocused] = React.useState<Date | null>(null)
    const focusRequested = React.useRef(false)

    // Re-sync the displayed month only when the value itself moves to another month.
    const valueMonth = monthStart(value)
    if (valueMonth.getTime() !== seenValueMonth) {
      setSeenValueMonth(valueMonth.getTime())
      setDisplayed(valueMonth)
      setFocused(null)
    }

    const gridStart = addDays(
      displayed,
      -((displayed.getDay() - weekStartsOn + DAYS_PER_WEEK) % DAYS_PER_WEEK),
    )
    const days = Array.from({ length: GRID_DAYS }, (_, i) => addDays(gridStart, i))
    const inGrid = (d: Date): boolean => {
      const t = localDayStart(d).getTime()
      return t >= gridStart.getTime() && t <= days[GRID_DAYS - 1].getTime()
    }
    const selected = localDayStart(value)
    const tabStopKey = dayKey(
      focused && inGrid(focused) ? focused : inGrid(selected) ? selected : displayed,
    )
    const todayKey = dayKey(new Date())
    const marked = new Set((markedDates ?? []).map(dayKey))
    const rangeStart = highlightRange ? localDayStart(highlightRange.start).getTime() : 0
    const rangeEnd = highlightRange ? localDayStart(highlightRange.end).getTime() : -1

    React.useEffect(() => {
      if (!focusRequested.current || !focused) return
      focusRequested.current = false
      rootRef.current?.querySelector<HTMLButtonElement>(`[data-date="${dayKey(focused)}"]`)?.focus()
    }, [focused, displayed])

    const showMonth = (year: number, month: number): void => {
      setDisplayed(makeDate(year, month, 1))
      setFocused(null)
    }
    const shiftMonth = (delta: number): void =>
      showMonth(displayed.getFullYear(), displayed.getMonth() + delta)
    const headerContext: MiniMonthHeaderContext = {
      displayed,
      label: monthFormat.format(displayed),
      size,
      showMonth,
      showPreviousMonth: () => shiftMonth(-1),
      showNextMonth: () => shiftMonth(1),
    }

    const pick = (day: Date): void => {
      setDisplayed(monthStart(day))
      onValueChange(day)
    }

    // Where a navigation key moves focus from `day`, or null for a key the grid ignores.
    const keyTarget = (key: string, day: Date): Date | null => {
      const step = ARROW_STEP[key]
      if (step !== undefined) return addDays(day, step)
      const column = (day.getDay() - weekStartsOn + DAYS_PER_WEEK) % DAYS_PER_WEEK
      if (key === 'Home') return addDays(day, -column)
      if (key === 'End') return addDays(day, DAYS_PER_WEEK - 1 - column)
      if (key === 'PageUp') return addMonths(day, -1)
      if (key === 'PageDown') return addMonths(day, 1)
      return null
    }

    const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, day: Date): void => {
      const next = keyTarget(event.key, day)
      if (!next) return
      event.preventDefault()
      focusRequested.current = true
      setFocused(next)
      setDisplayed(monthStart(next))
    }

    return (
      <div
        ref={setRefs}
        className={cn(sz.root, 'select-none text-foreground', className)}
        {...props}
      >
        {renderHeader ? (
          <>
            {renderHeader(headerContext)}
            <div aria-live="polite" className="sr-only">
              {headerContext.label}
            </div>
          </>
        ) : (
          <DefaultHeader {...headerContext} />
        )}
        <table role="grid" className="w-full border-collapse">
          <thead>
            <tr>
              {days.slice(0, DAYS_PER_WEEK).map((d) => (
                <th
                  key={d.getDay()}
                  scope="col"
                  aria-label={weekdayLong.format(d)}
                  className={`${sz.step} p-0 text-center text-xs font-medium text-muted-foreground`}
                >
                  {weekdayNarrow.format(d)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: WEEKS_SHOWN }, (_, week) => (
              <tr key={week}>
                {days.slice(week * DAYS_PER_WEEK, (week + 1) * DAYS_PER_WEEK).map((day) => {
                  const key = dayKey(day)
                  const time = day.getTime()
                  const inRange = time >= rangeStart && time <= rangeEnd
                  const isSelected = key === dayKey(selected)
                  const outside = day.getMonth() !== displayed.getMonth()
                  return (
                    <td key={key} className="p-0 text-center">
                      <button
                        type="button"
                        data-date={key}
                        data-marked={marked.has(key) ? 'true' : undefined}
                        data-in-range={inRange ? 'true' : undefined}
                        aria-label={dayNameFormat.format(day)}
                        aria-pressed={isSelected}
                        aria-current={key === todayKey ? 'date' : undefined}
                        tabIndex={key === tabStopKey ? 0 : -1}
                        onClick={() => pick(day)}
                        onKeyDown={(e) => onKeyDown(e, day)}
                        className={cn(
                          `relative inline-flex ${sz.step} items-center justify-center rounded-md text-sm ${FOCUS_BANDS}`,
                          // Firefox forces the transparent outline to CanvasText, which reads as the selected day's border.
                          'forced-colors:focus-visible:outline-[color:Highlight]',
                          outside ? 'text-muted-foreground' : 'text-foreground',
                          inRange && 'bg-accent-subtle text-accent-subtle-foreground',
                          !inRange && 'hover:bg-muted',
                          key === todayKey && 'font-bold underline',
                          isSelected &&
                            'bg-primary text-primary-foreground hover:bg-primary forced-colors:border-2 forced-colors:border-[color:CanvasText] forced-colors:focus-visible:outline-offset-0',
                          // Forced colours repaint both fills as Canvas: selected is a solid border, range a dashed one.
                          inRange &&
                            !isSelected &&
                            'forced-colors:border forced-colors:border-dashed forced-colors:border-[color:CanvasText]',
                        )}
                      >
                        {day.getDate()}
                        {marked.has(key) && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 size-1 rounded-full bg-current forced-colors:bg-[color:CanvasText]"
                          />
                        )}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  },
)
MiniMonth.displayName = 'MiniMonth'
