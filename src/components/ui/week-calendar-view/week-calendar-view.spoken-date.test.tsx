import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// Every chip name in the week view says its column's day.

const overnight: CalendarEvent = {
  id: 'n',
  title: 'Night shift',
  start: '2026-05-04T22:00:00',
  end: '2026-05-05T02:00:00',
}

describe('WeekCalendarView spoken dates', () => {
  it("names each piece of an overnight event by its own column's day", () => {
    render(<WeekCalendarView defaultWeekStart="2026-05-04" events={[overnight]} />)
    const pieces = screen.getAllByRole('button', { name: /^Night shift/ })
    expect(pieces).toHaveLength(2)
    expect(pieces[0]).toHaveAccessibleName(/, Monday, May 4$/)
    expect(pieces[1]).toHaveAccessibleName(/, Tuesday, May 5$/)
  })

  it("names each all-day strip chip by its column's day, with completed before locked", () => {
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-04"
        events={[
          {
            id: 'a',
            title: 'Offsite',
            start: '2026-05-04T00:00:00',
            end: '2026-05-06T00:00:00',
            allDay: true,
            completed: true,
            locked: true,
          },
        ]}
        onEventClick={() => undefined}
      />,
    )
    const cells = screen.getAllByRole('button', { name: /^Offsite/ })
    expect(cells).toHaveLength(2)
    expect(cells[0]).toHaveAccessibleName(/^Offsite ?, Monday, May 4 ?, completed ?, locked$/)
    expect(cells[1]).toHaveAccessibleName(/^Offsite ?, Tuesday, May 5 ?, completed ?, locked$/)
  })

  it('names an inert all-day chip the same way', () => {
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-04"
        events={[
          {
            id: 'b',
            title: 'Holiday',
            start: '2026-05-05T00:00:00',
            end: '2026-05-06T00:00:00',
            allDay: true,
          },
        ]}
      />,
    )
    expect(screen.getByLabelText('Holiday, Tuesday, May 5')).toHaveTextContent(
      'Holiday, Tuesday, May 5',
    )
  })
})
