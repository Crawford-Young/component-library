import type * as React from 'react'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// #374 review: a day whose first chip appears after mount (async load, a create into an empty day)
// must still read the chip font, and an edit that adds an emoji title must re-measure.

const COLUMN_PX = 55
const FONT = '16px'

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => COLUMN_PX)
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) =>
    el.classList.contains('pointer-events-auto')
      ? ({ fontSize: FONT } as CSSStyleDeclaration)
      : real(el, pseudo),
  )
})
afterEach(() => vi.restoreAllMocks())

const pair: CalendarEvent[] = [
  { id: 'a', title: 'Run', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
  { id: 'b', title: 'Gym', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
]

function overlayPx(title: string): number {
  const root = screen.getByRole('button', { name: new RegExp(`^${title}`, 'u') }).parentElement!
  return (Number.parseFloat(/calc\(([\d.]+)%/.exec(root.style.width)![1]!) / 100) * COLUMN_PX
}

describe('WeekCalendarView title floor re-measures on event changes (#374)', () => {
  it('reads the chip font when events arrive after mount (resyncToken)', () => {
    const { rerender } = render(
      <WeekCalendarView defaultWeekStart="2026-05-03" events={[]} resyncToken={0} />,
    )
    rerender(<WeekCalendarView defaultWeekStart="2026-05-03" events={pair} resyncToken={1} />)
    expect(overlayPx('Gym')).toBeCloseTo(Math.ceil(2.15 * 16 + 6), 5)
  })

  it('re-measures with the emoji claim when an edit adds an emoji title', () => {
    const { rerender } = render(
      <WeekCalendarView defaultWeekStart="2026-05-03" events={pair} resyncToken={0} />,
    )
    const withEmoji = [{ ...pair[0]!, title: '🏃 Run' }, pair[1]!]
    rerender(<WeekCalendarView defaultWeekStart="2026-05-03" events={withEmoji} resyncToken={1} />)
    expect(overlayPx('Gym')).toBeCloseTo(Math.ceil(2.4 * 16 + 6), 5)
  })

  it("reads the chip font when a fixed window change reveals a day's first chip", () => {
    const at = (hourStart: number): React.ReactElement => (
      <WeekCalendarView
        defaultWeekStart="2026-05-03"
        events={pair}
        fixedWindow
        hourStart={hourStart}
        hourCount={1}
      />
    )
    const { rerender } = render(at(12))
    rerender(at(9))
    expect(overlayPx('Gym')).toBeCloseTo(Math.ceil(2.15 * 16 + 6), 5)
  })
})
