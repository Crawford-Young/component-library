import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from '@/components/ui/week-calendar-view'

// #351: a move whose start would land before 00:00 clamps there and keeps its duration.
// happy-dom has no column rects, so the drop day is column 0 (Sun 2026-05-03).
const VALID_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/

function renderWeek(events: CalendarEvent[], extra: Partial<WeekCalendarViewProps> = {}) {
  return render(<WeekCalendarView defaultWeekStart="2026-05-04" events={events} {...extra} />)
}

describe('WeekCalendarView move above midnight (#351)', () => {
  it('default mode: clamps the start at 00:00 and keeps the duration', () => {
    const onEventMove = vi.fn()
    renderWeek(
      [{ id: 'm', title: 'Night', start: '2026-05-04T01:00:00', end: '2026-05-04T12:00:00' }],
      { onEventMove },
    )
    const chip = screen.getByRole('button', { name: /night/i })
    fireEvent.pointerDown(chip, { clientY: 602, clientX: 100 })
    fireEvent.pointerMove(chip, { clientY: 0, clientX: 100 })
    fireEvent.pointerUp(chip)
    expect(onEventMove).toHaveBeenCalledTimes(1)
    const moved = onEventMove.mock.calls[0][0] as CalendarEvent
    expect(moved.start).toMatch(VALID_ISO)
    expect(moved.start).toBe('2026-05-03T00:00:00')
    expect(moved.end).toBe('2026-05-03T11:00:00')
  })

  it('fixedWindow: a top-cut chip dragged up clamps at 00:00 with its full duration', () => {
    const onEventMove = vi.fn()
    renderWeek(
      [{ id: 'm', title: 'Midnight', start: '2026-05-04T00:00:00', end: '2026-05-04T10:00:00' }],
      { onEventMove, hourStart: 9, hourCount: 8, fixedWindow: true },
    )
    const chip = screen.getByRole('button', { name: /midnight/i })
    fireEvent.pointerDown(chip, { clientY: 42, clientX: 100 })
    fireEvent.pointerMove(chip, { clientY: 0, clientX: 100 })
    fireEvent.pointerUp(chip)
    const moved = onEventMove.mock.calls[0][0] as CalendarEvent
    expect(moved.start).toBe('2026-05-03T00:00:00')
    expect(moved.end).toBe('2026-05-03T10:00:00')
  })

  it('the move ghost shows the clamped position during the drag', () => {
    renderWeek(
      [{ id: 'm', title: 'Night', start: '2026-05-04T01:00:00', end: '2026-05-04T12:00:00' }],
      { onEventMove: vi.fn(), hourStart: 0, hourCount: 24 },
    )
    const chip = screen.getByRole('button', { name: /night/i })
    fireEvent.pointerDown(chip, { clientY: 602, clientX: 100 })
    fireEvent.pointerMove(chip, { clientY: 0, clientX: 100 })
    const ghost = screen.getByTestId('ghost-event')
    // 00:00 start (top 0%), 11 h of 24 tall
    expect(parseFloat(ghost.style.top)).toBeCloseTo(0)
    expect(parseFloat(ghost.style.height)).toBeCloseTo((11 / 24) * 100)
  })
})
