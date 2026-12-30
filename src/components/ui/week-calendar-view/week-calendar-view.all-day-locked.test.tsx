import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// #677: a locked all-day event says so in its accessible name, as a locked timed chip does.
const events: CalendarEvent[] = [
  {
    id: 'a',
    title: 'Offsite',
    start: '2026-05-04T00:00:00',
    end: '2026-05-05T00:00:00',
    allDay: true,
    locked: true,
  },
  {
    id: 'b',
    title: 'Holiday',
    start: '2026-05-05T00:00:00',
    end: '2026-05-06T00:00:00',
    allDay: true,
  },
]

describe('WeekCalendarView all-day locked name (#677)', () => {
  it('names a clickable locked event by its title and the lock word', () => {
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-04"
        events={events}
        onEventClick={() => undefined}
      />,
    )
    expect(
      screen.getByRole('button', { name: /^Offsite ?, Monday, May 4 ?, locked$/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Holiday ?, Tuesday, May 5$/ })).toBeInTheDocument()
  })

  it('takes lockedLabel, on an inert event too', () => {
    render(
      <WeekCalendarView defaultWeekStart="2026-05-04" events={events} lockedLabel="protected" />,
    )
    expect(screen.getByLabelText('Offsite, Monday, May 4, protected')).toHaveTextContent(
      'Offsite, Monday, May 4, protected',
    )
    expect(screen.getByLabelText(/^Holiday,/)).toHaveTextContent(/^Holiday, Tuesday, May 5$/)
  })
})
