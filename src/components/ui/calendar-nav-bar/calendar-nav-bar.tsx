import * as React from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'

export type CalendarNavSource = 'prev' | 'next' | 'select' | 'today'

export interface CalendarNavBarProps {
  readonly currentDate: Date
  readonly onDateChange: (date: Date, source: CalendarNavSource) => void
  /**
   * Days the previous / next buttons jump (default 7). Their names follow it: "Previous week" at
   * 7, "Previous day" at 1, "Previous N days" otherwise. Below 7, Today is disabled only when
   * `currentDate` is today's local day (at 7: when it is in today's week).
   */
  readonly stepDays?: number
  /**
   * How a 7-day range is aligned (default `'sunday'`). `'date'` means the range starts on
   * `currentDate` itself (`WeekCalendarView` `weekAlign="date"`), so Today is disabled only when
   * `currentDate` is today's local day, as below 7. Stepping is unchanged.
   */
  readonly weekAlign?: 'sunday' | 'date'
  readonly className?: string
}

const DAYS_PER_WEEK = 7
/** At least 24px tall (WCAG 2.5.8), 44px on touch like the buttons beside them. */
const SELECT_CLS = 'min-h-6 py-0.5 pl-1 pr-5 text-xs [@media(pointer:coarse)]:min-h-11'

function stepNoun(stepDays: number): string {
  if (stepDays === DAYS_PER_WEEK) return 'week'
  return stepDays === 1 ? 'day' : `${stepDays} days`
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const CURRENT_YEAR = new Date().getFullYear()

function clampDay(day: number, year: number, month: number): number {
  return Math.min(day, new Date(year, month + 1, 0).getDate())
}

function getSundayOf(d: Date): string {
  const copy = new Date(d)
  copy.setDate(copy.getDate() - copy.getDay())
  return `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}-${String(copy.getDate()).padStart(2, '0')}`
}

export function CalendarNavBar({
  currentDate,
  onDateChange,
  stepDays = DAYS_PER_WEEK,
  weekAlign = 'sunday',
  className,
}: CalendarNavBarProps): React.JSX.Element {
  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const day = currentDate.getDate()

  const years = Array.from({ length: 21 }, (_, i) => CURRENT_YEAR - 10 + i)

  function handlePrev(): void {
    const d = new Date(currentDate)
    d.setDate(d.getDate() - stepDays)
    onDateChange(d, 'prev')
  }

  function handleNext(): void {
    const d = new Date(currentDate)
    d.setDate(d.getDate() + stepDays)
    onDateChange(d, 'next')
  }

  function handleDayChange(e: React.ChangeEvent<HTMLSelectElement>): void {
    onDateChange(new Date(year, month, clampDay(Number(e.target.value), year, month)), 'select')
  }

  function handleMonthChange(e: React.ChangeEvent<HTMLSelectElement>): void {
    const newMonth = Number(e.target.value)
    onDateChange(new Date(year, newMonth, clampDay(day, year, newMonth)), 'select')
  }

  function handleYearChange(e: React.ChangeEvent<HTMLSelectElement>): void {
    const newYear = Number(e.target.value)
    onDateChange(new Date(newYear, month, clampDay(day, newYear, month)), 'select')
  }

  const now = new Date()
  const isCurrentRange =
    stepDays === DAYS_PER_WEEK && weekAlign === 'sunday'
      ? getSundayOf(currentDate) === getSundayOf(now)
      : isSameLocalDay(currentDate, now)
  const noun = stepNoun(stepDays)

  function handleToday(): void {
    onDateChange(new Date(), 'today')
  }

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-1 border-b px-2 py-1.5',
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Previous ${noun}`}
          onClick={handlePrev}
        >
          ←
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isCurrentRange}
          onClick={handleToday}
        >
          Today
        </Button>
      </div>
      {/*
        #361 / #377: no container query, so the bar keeps its content width in a shrink-to-fit
        parent. The selects and Next share one flex item whose 16rem basis (256px at 16px text,
        scaling with it) is their natural width: where it fits beside the Previous / Today group
        the selects sit on one row at full width, where it does not the whole item wraps onto its
        own row, in DOM order. Where that row is still too narrow (large text on a phone) the
        selects wrap among themselves, and Next drops below them once the widest select no longer
        fits beside it, rather than shrinking and clipping the month.
      */}
      <div className="flex min-w-0 flex-1 basis-[16rem] flex-wrap items-center gap-1">
        <div className="flex flex-1 flex-wrap items-center justify-center gap-1">
          <NativeSelect
            aria-label="Day"
            value={day}
            onChange={handleDayChange}
            wrapperClassName="shrink-0"
            className={SELECT_CLS}
          >
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Month"
            value={month}
            onChange={handleMonthChange}
            wrapperClassName="min-w-0"
            className={SELECT_CLS}
          >
            {MONTHS.map((m, i) => (
              <option key={i} value={i}>
                {m}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Year"
            value={year}
            onChange={handleYearChange}
            wrapperClassName="shrink-0"
            className={SELECT_CLS}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="ml-auto shrink-0"
          aria-label={`Next ${noun}`}
          onClick={handleNext}
        >
          →
        </Button>
      </div>
    </div>
  )
}
