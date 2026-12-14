import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FOCUS_BANDS } from '@/lib/focus'
import { cn } from '@/lib/utils'

const DAYS_PER_WEEK = 7
const WEEKS_SHOWN = 6
const GRID_DAYS = DAYS_PER_WEEK * WEEKS_SHOWN
const ARROW_STEP: Readonly<Record<string, number>> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -DAYS_PER_WEEK,
  ArrowDown: DAYS_PER_WEEK,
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
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

function monthStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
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

/** Compact month grid date picker for sidebars. Local-day semantics throughout. */
export const MiniMonth = React.forwardRef<HTMLDivElement, MiniMonthProps>(
  (
    { value, onValueChange, highlightRange, markedDates, weekStartsOn = 0, className, ...props },
    ref,
  ) => {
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
      const t = startOfDay(d).getTime()
      return t >= gridStart.getTime() && t <= days[GRID_DAYS - 1].getTime()
    }
    const selected = startOfDay(value)
    const tabStopKey = dayKey(
      focused && inGrid(focused) ? focused : inGrid(selected) ? selected : displayed,
    )
    const todayKey = dayKey(new Date())
    const marked = new Set((markedDates ?? []).map(dayKey))
    const rangeStart = highlightRange ? startOfDay(highlightRange.start).getTime() : 0
    const rangeEnd = highlightRange ? startOfDay(highlightRange.end).getTime() : -1

    React.useEffect(() => {
      if (!focusRequested.current || !focused) return
      focusRequested.current = false
      rootRef.current?.querySelector<HTMLButtonElement>(`[data-date="${dayKey(focused)}"]`)?.focus()
    }, [focused, displayed])

    const shiftMonth = (delta: number): void => {
      setDisplayed(new Date(displayed.getFullYear(), displayed.getMonth() + delta, 1))
      setFocused(null)
    }

    const pick = (day: Date): void => {
      setDisplayed(monthStart(day))
      onValueChange(day)
    }

    const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, day: Date): void => {
      const step = ARROW_STEP[event.key]
      if (step === undefined) return
      event.preventDefault()
      const next = addDays(day, step)
      focusRequested.current = true
      setFocused(next)
      setDisplayed(monthStart(next))
    }

    return (
      <div ref={setRefs} className={cn('w-64 select-none text-foreground', className)} {...props}>
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
            className={`inline-flex size-8 items-center justify-center rounded-md hover:bg-muted ${FOCUS_BANDS}`}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <div aria-live="polite" className="text-sm font-medium">
            {monthFormat.format(displayed)}
          </div>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
            className={`inline-flex size-8 items-center justify-center rounded-md hover:bg-muted ${FOCUS_BANDS}`}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
        <table role="grid" className="w-full border-collapse">
          <thead>
            <tr>
              {days.slice(0, DAYS_PER_WEEK).map((d) => (
                <th
                  key={d.getDay()}
                  scope="col"
                  aria-label={weekdayLong.format(d)}
                  className="size-8 p-0 text-center text-xs font-medium text-muted-foreground"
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
                          `relative inline-flex size-8 items-center justify-center rounded-md text-sm ${FOCUS_BANDS}`,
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
