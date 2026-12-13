import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from '@/components/ui/week-calendar-view'

// #360: an event ending at local midnight is the next day's 00:00 (never `T24:00:00`), and the
// ghosts read that end as the bottom slot (96), not slot 0.
const FULL_DAY = { hourStart: 0, hourCount: 24 }
const LATE: CalendarEvent = {
  id: 'l',
  title: 'Late',
  start: '2026-05-04T22:00:00',
  end: '2026-05-05T00:00:00',
}

function renderWeek(extra: Partial<WeekCalendarViewProps>) {
  return render(
    <WeekCalendarView defaultWeekStart="2026-05-04" events={[LATE]} {...FULL_DAY} {...extra} />,
  )
}

describe('WeekCalendarView midnight end (#360)', () => {
  it('a resize-end to the bottom slot emits the next day at T00:00:00', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize, events: [{ ...LATE, end: '2026-05-04T23:00:00' }] })
    const handle = document.querySelector('[data-resize="end"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(handle, { clientY: 5000, clientX: 100 })
    fireEvent.pointerUp(handle)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe('2026-05-05T00:00:00')
  })

  it('a resize-end to a mid-day slot is unchanged', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize })
    const handle = document.querySelector('[data-resize="end"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(handle, { clientY: 0, clientX: 100 })
    fireEvent.pointerUp(handle)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe('2026-05-04T00:15:00')
  })

  it('the resize-start ghost of an event ending at midnight reaches the bottom', () => {
    renderWeek({ onEventResize: vi.fn() })
    const handle = document.querySelector('[data-resize="start"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(handle, { clientY: 0, clientX: 100 })
    const ghost = screen.getByTestId('ghost-event')
    // slot 0 to slot 96 of 96: the whole column
    expect(parseFloat(ghost.style.top)).toBeCloseTo(0)
    expect(parseFloat(ghost.style.height)).toBeCloseTo(100)
  })

  it('the recurrence-select ghost of an event ending at midnight spans 22:00 to the bottom', () => {
    renderWeek({ onEventMove: vi.fn(), onEventEdit: vi.fn() })
    const chip = screen.getByRole('button', { name: /late/i })
    fireEvent.pointerDown(chip, { pointerId: 1, clientX: 100, clientY: 200, shiftKey: true })
    const ghost = screen.getAllByTestId('ghost-event')[0]
    expect(parseFloat(ghost.style.top)).toBeCloseTo((88 / 96) * 100)
    expect(parseFloat(ghost.style.height)).toBeCloseTo((8 / 96) * 100)
  })
})
