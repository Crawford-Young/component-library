import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { buildOverlapLayout } from './overlap'
import { WeekCalendarView } from './week-calendar-view'

// The real layout, counted: a module-level mock is the only way to see how often the view calls it.
vi.mock('./overlap', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./overlap')>()
  return { ...actual, buildOverlapLayout: vi.fn(actual.buildOverlapLayout) }
})

const WEEK_START = '2026-05-04' // Monday
const DAYS_IN_WEEK = 7

const events: CalendarEvent[] = [
  { id: 'a', title: 'Event A', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
  { id: 'b', title: 'Event B', start: '2026-05-04T09:30:00', end: '2026-05-04T10:30:00' },
]

// Hover, drag and selection re-render the grid far more often than its events change (#268).
describe('overlap layout memo', () => {
  it('lays out each day once until the timed events change', () => {
    const layout = vi.mocked(buildOverlapLayout)
    layout.mockClear()
    const { rerender } = render(<WeekCalendarView defaultWeekStart={WEEK_START} events={events} />)
    expect(layout).toHaveBeenCalledTimes(DAYS_IN_WEEK)

    rerender(<WeekCalendarView defaultWeekStart={WEEK_START} events={events} use24h />)
    expect(layout).toHaveBeenCalledTimes(DAYS_IN_WEEK)

    // New events reach the view's local state through resyncToken.
    const moved = [events[0]!, { ...events[1]!, start: '2026-05-04T11:00:00' }]
    rerender(
      <WeekCalendarView defaultWeekStart={WEEK_START} events={moved} use24h resyncToken={1} />,
    )
    expect(layout.mock.calls.length).toBeGreaterThan(DAYS_IN_WEEK)
    // Each day is laid out with its own events only: both on Monday, none on any other day.
    const lastWeek = layout.mock.calls.slice(-DAYS_IN_WEEK).map(([dayEvents]) => dayEvents)
    expect(lastWeek.map((dayEvents) => dayEvents.map((e) => e.id)).sort()).toEqual([
      ...Array<string[]>(DAYS_IN_WEEK - 1).fill([]),
      ['a', 'b'],
    ])
  })
})
