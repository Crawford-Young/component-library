import { render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

/*
 * #423: middle-day continuation strips are held to a 12px floor each, the lane growing past the
 * left quarter up to half the column; past that the strips split the half evenly. The week of
 * Sun 3 May 2026: Tuesday 5 May is column 2, where all three strips meet.
 */

const TUE = 2
/** The strip floor the view measures each column against. */
const STRIP_FLOOR_PX = 12
const STRIPS: readonly CalendarEvent[] = [
  { id: 'c1', title: 'Conference', start: '2026-05-04T20:00:00', end: '2026-05-07T08:00:00' },
  { id: 'c2', title: 'Retreat', start: '2026-05-04T18:00:00', end: '2026-05-08T09:00:00' },
  { id: 'c3', title: 'Road trip', start: '2026-05-03T22:00:00', end: '2026-05-06T07:00:00' },
]

let columnPx = 0

beforeEach(() => {
  // happy-dom has no layout: every element reports this width, and only the view reads it.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => columnPx)
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** Tuesday's strips' widths, as percentages of the column, left to right. */
function stripWidths(): number[] {
  render(<WeekCalendarView defaultWeekStart="2026-05-03" events={[...STRIPS]} />)
  const columns = [
    ...new Set([...document.querySelectorAll('[data-drag-cell]')].map((c) => c.parentElement!)),
  ]
  return within(columns[TUE] as HTMLElement)
    .getAllByRole('button', { name: /continues all day/ })
    .map((b) => b.parentElement!.style.width)
    .map((w) => Number.parseFloat(/calc\(([\d.]+)%/.exec(w)![1]!))
}

describe('WeekCalendarView continuation strip floor (#423)', () => {
  it('keeps three strips in the left quarter of a wide column', () => {
    columnPx = 400
    for (const w of stripWidths()) expect(w).toBeCloseTo(100 / 4 / 3, 6)
  })

  it('holds each strip to its 12px floor where the quarter is too narrow', () => {
    columnPx = 100
    for (const w of stripWidths()) expect(w).toBeCloseTo((STRIP_FLOOR_PX / columnPx) * 100, 6)
  })

  it('splits half the column evenly where the floors pass it', () => {
    // 60px: three 12px floors pass the half; a phone column (#441) draws the summary instead.
    columnPx = 60
    for (const w of stripWidths()) expect(w).toBeCloseTo(100 / 2 / 3, 6)
  })
})
