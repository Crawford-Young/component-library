import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// #407: a recurring all-day event shows in the all-day row on every shown day its recurrence
// covers, expanded the way timed recurring events are. The shown week is Sun 3 - Sat 9 May 2026.

const WEEK_START = '2026-05-04'

function allDay(overrides: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: 'series',
    title: 'Gym',
    start: '2026-05-04T00:00:00',
    end: '2026-05-05T00:00:00',
    allDay: true,
    ...overrides,
  }
}

/** Pills in each all-day cell, Sun first. */
function pillsPerDay(): number[] {
  const row = screen.getByText('All day').parentElement as HTMLElement
  return Array.from(row.children)
    .slice(1)
    .map((cell) => cell.querySelectorAll('[aria-label]').length)
}

function renderWeek(events: CalendarEvent[]): void {
  render(<WeekCalendarView defaultWeekStart={WEEK_START} events={events} />)
}

describe('WeekCalendarView all-day recurrence (#407)', () => {
  it('shows a weekly all-day event on each of its weekdays in the shown week', () => {
    renderWeek([allDay({ recurrenceDays: ['Mon', 'Wed', 'Fri'] })])
    expect(pillsPerDay()).toEqual([0, 1, 0, 1, 0, 1, 0])
    expect(screen.getAllByLabelText(/^Gym, /)).toHaveLength(3)
  })

  it('shows a series that started in an earlier week on its weekdays in this one', () => {
    renderWeek([
      allDay({
        start: '2026-04-27T00:00:00',
        end: '2026-04-28T00:00:00',
        recurrenceDays: ['Mon', 'Thu'],
      }),
    ])
    expect(pillsPerDay()).toEqual([0, 1, 0, 0, 1, 0, 0])
  })

  it('keeps a legacy inclusive 23:59:59 occurrence on its own day', () => {
    renderWeek([allDay({ end: '2026-05-04T23:59:59', recurrenceDays: ['Mon', 'Tue'] })])
    expect(pillsPerDay()).toEqual([0, 1, 1, 0, 0, 0, 0])
  })

  it('draws no occurrence before the series starts', () => {
    renderWeek([
      allDay({
        start: '2026-05-06T00:00:00',
        end: '2026-05-07T00:00:00',
        recurrenceDays: ['Mon', 'Wed'],
      }),
    ])
    expect(pillsPerDay()).toEqual([0, 0, 0, 1, 0, 0, 0])
  })

  it('spreads each occurrence of a multi-day series over every day it covers', () => {
    // Fri + Sat each week: this week's Friday occurrence covers Fri 8 and Sat 9.
    renderWeek([
      allDay({ start: '2026-05-01T00:00:00', end: '2026-05-03T00:00:00', recurrenceDays: ['Fri'] }),
    ])
    expect(pillsPerDay()).toEqual([0, 0, 0, 0, 0, 1, 1])
  })

  it('shows the tail of a multi-day occurrence that starts before the shown week', () => {
    // Sat + Sun each week: Sat 2's occurrence reaches Sun 3, the first shown day.
    renderWeek([
      allDay({ start: '2026-04-25T00:00:00', end: '2026-04-27T00:00:00', recurrenceDays: ['Sat'] }),
    ])
    expect(pillsPerDay()).toEqual([1, 0, 0, 0, 0, 0, 1])
  })

  it('shows two overlapping multi-day occurrences side by side on a shared day', () => {
    // Two days each, on Mon and Tue: Tue 5 holds the Monday occurrence's tail and Tuesday's start.
    renderWeek([
      allDay({
        start: '2026-05-04T00:00:00',
        end: '2026-05-06T00:00:00',
        recurrenceDays: ['Mon', 'Tue'],
      }),
    ])
    expect(pillsPerDay()).toEqual([0, 1, 2, 1, 0, 0, 0])
  })
})
