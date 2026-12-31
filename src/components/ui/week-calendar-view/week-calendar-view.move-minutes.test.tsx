import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from '@/components/ui/week-calendar-view'

// A move that only changes the day keeps the event's own minutes; one that changes the time snaps
// to quarter hours. happy-dom has no column rects, so the drop day is column 0 (Sun 2026-05-03).
const EVENT: CalendarEvent = {
  id: 'e',
  title: 'Standup',
  start: '2026-05-04T09:10:00',
  end: '2026-05-04T09:55:00',
}

function drag(toY: number): CalendarEvent & { readonly ghost: string } {
  const onEventMove = vi.fn()
  render(
    <WeekCalendarView
      defaultWeekStart="2026-05-04"
      events={[EVENT]}
      hourStart={0}
      hourCount={24}
      hourHeight={56}
      onEventMove={onEventMove}
    />,
  )
  const chip = screen.getByRole('button', { name: /standup/i })
  const atNine = 9 * 56 + 14
  fireEvent.pointerDown(chip, { clientY: atNine, clientX: 100 })
  fireEvent.pointerMove(chip, { clientY: atNine + toY, clientX: 160 })
  const ghost = screen.getByTestId('ghost-event').textContent ?? ''
  fireEvent.pointerUp(chip)
  return { ...(onEventMove.mock.calls[0]![0] as CalendarEvent), ghost }
}

describe('WeekCalendarView move and the minutes inside a quarter hour', () => {
  it('a sideways move keeps 9:10', () => {
    const moved = drag(0)
    expect(moved.ghost).toContain('9:10')
    expect(moved.start).toBe(new Date(2026, 4, 3, 9, 10).toISOString())
    expect(moved.end).toBe(new Date(2026, 4, 3, 9, 55).toISOString())
  })

  it('a move to another time still snaps', () => {
    const moved = drag(56)
    expect(moved.ghost).toContain('10:00')
    expect(moved.start).toBe(new Date(2026, 4, 3, 10, 0).toISOString())
    expect(moved.end).toBe(new Date(2026, 4, 3, 10, 45).toISOString())
  })
})
