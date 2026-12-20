import * as React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { FOCUS_BANDS } from '@/lib/focus'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select'
import type { MiniMonthHeaderContext } from './mini-month'
import { MINI_MONTH_SIZE } from './mini-month-size'

const MONTHS_PER_YEAR = 12
/** Default number of years the year select lists either side of the current year. */
export const MINI_MONTH_YEAR_SPAN = 10
/** Any year works to name a month; 2000 is just a fixed one. */
const NAME_REFERENCE_YEAR = 2000
const monthNameFormat = new Intl.DateTimeFormat('en-US', { month: 'long' })
const MONTH_NAMES: readonly string[] = Array.from({ length: MONTHS_PER_YEAR }, (_, month) =>
  monthNameFormat.format(new Date(NAME_REFERENCE_YEAR, month, 1)),
)

/**
 * The years a year select offers: `span` either side of `currentYear`, plus `shownYear` as one
 * extra option when it lies outside that window, so the select always holds the value it shows
 * yet a far date never makes the list long.
 */
export function miniMonthYearOptions(
  currentYear: number,
  shownYear: number,
  span: number = MINI_MONTH_YEAR_SPAN,
): readonly number[] {
  const first = currentYear - span
  const last = currentYear + span
  const window = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  if (shownYear < first) return [shownYear, ...window]
  if (shownYear > last) return [...window, shownYear]
  return window
}

export interface MiniMonthSelectHeaderProps extends MiniMonthHeaderContext {
  /** Years listed either side of the current year. Default 10. */
  readonly yearSpan?: number
}

/**
 * A `MiniMonth` `renderHeader` preset: previous arrow, Month select, Year select, next arrow,
 * so a far date is two picks. Built only from {@link MiniMonthHeaderContext}:
 * `renderHeader={(ctx) => <MiniMonthSelectHeader {...ctx} />}`.
 */
export function MiniMonthSelectHeader({
  displayed,
  size,
  showMonth,
  showPreviousMonth,
  showNextMonth,
  yearSpan,
}: MiniMonthSelectHeaderProps): React.JSX.Element {
  const sz = MINI_MONTH_SIZE[size]
  const step = `inline-flex ${sz.step} shrink-0 items-center justify-center rounded-md hover:bg-muted ${FOCUS_BANDS}`
  const years = miniMonthYearOptions(new Date().getFullYear(), displayed.getFullYear(), yearSpan)
  return (
    <div className="mb-2 flex items-center justify-between gap-1">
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
          <SelectTrigger aria-label="Month" className={`${sz.trigger} min-w-0 flex-1 px-2 text-sm`}>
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
            className={`${sz.trigger} w-[5.5rem] shrink-0 px-2 text-sm`}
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
}
