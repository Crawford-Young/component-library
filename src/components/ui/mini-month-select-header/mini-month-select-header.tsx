import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FOCUS_BANDS } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select'
import type { MiniMonthHeaderContext } from '../mini-month'
import { MINI_MONTH_SIZE } from '../mini-month/mini-month-size'

const MONTHS_PER_YEAR = 12
const DEFAULT_YEAR_SPAN = 10
/** Any year works to name a month; 2000 is just a fixed one. */
const NAME_REFERENCE_YEAR = 2000
const monthNameFormat = new Intl.DateTimeFormat('en-US', { month: 'long' })
const MONTH_NAMES: readonly string[] = Array.from({ length: MONTHS_PER_YEAR }, (_, month) =>
  monthNameFormat.format(new Date(NAME_REFERENCE_YEAR, month, 1)),
)

/**
 * The years a year select offers: `span` (default 10; floored to a whole number, never below 0, and a non-finite span falls back to the default)
 * either side of `currentYear`, plus `shownYear` (both floored) as one extra option when it lies outside that
 * window, so the select always holds the value it shows yet a far date never makes the list long.
 */
export function miniMonthYearOptions(
  currentYear: number,
  shownYear: number,
  span: number = DEFAULT_YEAR_SPAN,
): readonly number[] {
  const reach = Number.isFinite(span) ? Math.max(0, Math.floor(span)) : DEFAULT_YEAR_SPAN
  const centre = Math.floor(currentYear)
  const shown = Math.floor(shownYear)
  const first = centre - reach
  const last = centre + reach
  const window = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  if (shown < first) return [shown, ...window]
  if (shown > last) return [...window, shown]
  return window
}

export interface MiniMonthSelectHeaderProps
  extends MiniMonthHeaderContext, Omit<React.ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Years listed either side of `currentYear`; floored to a whole number. Default 10. */
  readonly yearSpan?: number
  /** The year the year window centres on. Default: this year. */
  readonly currentYear?: number
}

/**
 * A `MiniMonth` `renderHeader` preset: previous arrow, Month select, Year select, next arrow,
 * so a far date is two picks. Built only from {@link MiniMonthHeaderContext}:
 * `renderHeader={(ctx) => <MiniMonthSelectHeader {...ctx} />}`.
 */
export const MiniMonthSelectHeader = React.forwardRef<HTMLDivElement, MiniMonthSelectHeaderProps>(
  (
    {
      displayed,
      size,
      showMonth,
      showPreviousMonth,
      showNextMonth,
      // The remaining context field; it is not a DOM attribute, so it is dropped here.
      label: _label,
      yearSpan,
      currentYear = new Date().getFullYear(),
      className,
      ...props
    },
    ref,
  ) => {
    const sz = MINI_MONTH_SIZE[size]
    const step = `inline-flex ${sz.step} shrink-0 items-center justify-center rounded-md hover:bg-muted ${FOCUS_BANDS}`
    const years = miniMonthYearOptions(currentYear, displayed.getFullYear(), yearSpan)
    return (
      <div
        ref={ref}
        className={cn('mb-2 flex items-center justify-between gap-1', className)}
        {...props}
      >
        <button
          type="button"
          aria-label="Previous month"
          onClick={showPreviousMonth}
          className={step}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
          <Select
            value={String(displayed.getMonth())}
            onValueChange={(month) => showMonth(displayed.getFullYear(), Number(month))}
          >
            <SelectTrigger
              aria-label="Month"
              className={`${sz.trigger} min-w-0 flex-1 ${sz.pad} text-sm`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTH_NAMES.map((name, month) => (
                <SelectItem key={name} value={String(month)}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={String(displayed.getFullYear())}
            onValueChange={(year) => showMonth(Number(year), displayed.getMonth())}
          >
            <SelectTrigger
              aria-label="Year"
              className={`${sz.trigger} ${sz.yearWidth} shrink-0 ${sz.pad} text-sm`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={String(year)}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <button type="button" aria-label="Next month" onClick={showNextMonth} className={step}>
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>
    )
  },
)
MiniMonthSelectHeader.displayName = 'MiniMonthSelectHeader'
