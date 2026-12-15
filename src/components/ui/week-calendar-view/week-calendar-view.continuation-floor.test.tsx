import { cleanup, render, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { CONTINUATION_CAP, STRIP_FLOOR_PX } from './day-column-layout'
import { WeekCalendarView } from './week-calendar-view'

/*
 * #423: middle-day continuation strips are held to a floor each, the lane growing past the left
 * quarter up to half the column. #465: the floor is 26px, so a press's 24px circle never meets the
 * next strip's, and strips whose floors pass the half draw as one #430 summary instead. The week
 * of Sun 3 May 2026: Tuesday 5 May is column 2, where all three strips meet; Wednesday 6 has two.
 */

const TUE = 2
const WED = 3
/** WCAG 2.5.8's target: a 24px circle on each strip's centre clears the next strip's. */
const TARGET_PX = 24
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

function dayColumn(day: number): HTMLElement {
  render(<WeekCalendarView defaultWeekStart="2026-05-03" events={[...STRIPS]} />)
  const columns = [
    ...new Set([...document.querySelectorAll('[data-drag-cell]')].map((c) => c.parentElement!)),
  ]
  return columns[day] as HTMLElement
}

/** A day's strips' widths, as percentages of the column, left to right. */
function stripWidths(day = TUE): number[] {
  return within(dayColumn(day))
    .getAllByRole('button', { name: /continues all day/ })
    .map((b) => b.parentElement!.style.width)
    .map((w) => Number.parseFloat(/calc\(([\d.]+)%/.exec(w)![1]!))
}

describe('WeekCalendarView continuation strip floor (#423, #465)', () => {
  it('keeps three strips in the left quarter of a wide column', () => {
    columnPx = 400
    for (const w of stripWidths()) expect(w).toBeCloseTo(100 / 4 / 3, 6)
  })

  it('holds each strip to its 26px floor where the quarter is too narrow', () => {
    // 200px: three floors (78px) pass the quarter (50px) and fit in the half (100px).
    columnPx = 200
    const widths = stripWidths()
    expect(widths).toHaveLength(3)
    for (const w of widths) expect(w).toBeCloseTo((STRIP_FLOOR_PX / columnPx) * 100, 6)
  })

  it('draws one summary where the floors pass the half, at any width', () => {
    // 150px: three 26px floors (78px) pass the half (75px). A 500px week's 60px column too.
    for (const px of [150, 60]) {
      columnPx = px
      const tue = within(dayColumn(TUE))
      expect(tue.queryAllByRole('button', { name: /continues all day/ })).toHaveLength(0)
      expect(tue.getByRole('button', { name: '3 events continue on Tuesday 5' })).toBeVisible()
      cleanup()
    }
  })

  it('keeps split strips a 24px circle apart however clientWidth rounds the column (#471)', () => {
    // Until its ResizeObserver reports the fractional width (#476), the view reads the column's
    // integer `clientWidth`, as here. Its pixel-snapped edges sit under 1px from the true ones,
    // so a column that reads `read` px is wider than `read - 1`, and the shares it lays out
    // (floors over `read`) draw in that true width. The narrowest read that still splits `count`
    // strips is where their floors just fit the cap; there each strip's true width is the least of
    // any read, and it still keeps the next strip's centre past 24px.
    for (const [count, day] of [
      [3, TUE],
      [2, WED],
    ] as const) {
      const read = (count * STRIP_FLOOR_PX) / CONTINUATION_CAP
      columnPx = read - 1
      expect(
        within(dayColumn(day)).queryAllByRole('button', { name: /continues all day/ }),
      ).toEqual([])
      cleanup()
      columnPx = read
      const widths = stripWidths(day)
      expect(widths).toHaveLength(count)
      for (const w of widths) {
        expect((w / 100) * (read - 1)).toBeGreaterThan(TARGET_PX)
      }
      cleanup()
    }
  })
})
