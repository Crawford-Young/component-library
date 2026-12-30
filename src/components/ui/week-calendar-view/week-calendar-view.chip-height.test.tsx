import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

const WEEK = '2026-05-04'
const event = (id: string, title: string, end: string): CalendarEvent => ({
  id,
  title,
  start: '2026-05-04T08:00:00',
  end: `2026-05-04T${end}:00`,
})

const isOneLine = (title: string): boolean =>
  screen.getByText(title).parentElement !==
  screen.getByRole('button', { name: new RegExp(`^${title}`) })

describe('WeekCalendarView chip layout by drawn height', () => {
  // Drawn height = minutes * hourHeight / 60; two lines need 27.5px.
  it.each([
    [28, '08:30', true],
    [28, '08:45', true],
    [28, '09:00', false],
    [48, '08:30', true],
    [48, '08:45', false],
    [undefined, '08:30', false],
    [96, '08:15', true],
  ])('at hourHeight %s an event to %s is one line: %s', (hourHeight, end, oneLine) => {
    render(
      <WeekCalendarView
        defaultWeekStart={WEEK}
        hourHeight={hourHeight}
        events={[event('a', 'Nap', end)]}
      />,
    )
    expect(isOneLine('Nap')).toBe(oneLine)
  })

  it('a chip shorter than 15 minutes is laid out at the 15-minute height it is drawn at', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WEEK}
        hourHeight={28}
        events={[event('a', 'Nap', '08:05')]}
      />,
    )
    expect(screen.getByText('Nap').parentElement).toHaveStyle({ lineHeight: '7px' })
  })
})

describe('WeekCalendarView all-day chip target', () => {
  const allDay: CalendarEvent = {
    id: 'holiday',
    title: 'Holiday',
    start: '2026-05-05T00:00:00',
    end: '2026-05-06T00:00:00',
    allDay: true,
  }

  it('is 44px tall on a coarse pointer when it opens the event', () => {
    render(<WeekCalendarView defaultWeekStart={WEEK} events={[allDay]} onEventClick={vi.fn()} />)
    const chip = screen.getByRole('button', { name: /^Holiday ?,/ })
    expect(chip).toHaveClass('[@media(pointer:coarse)]:min-h-11')
    // A phone's day column is narrower than 44px: a minimum width would push it out of line.
    expect(chip.className).not.toContain('min-w-11')
  })

  it('stays a thin label when there is nothing to tap', () => {
    render(<WeekCalendarView defaultWeekStart={WEEK} events={[allDay]} />)
    expect(screen.getByText('Holiday').className).not.toContain('pointer:coarse')
  })
})
