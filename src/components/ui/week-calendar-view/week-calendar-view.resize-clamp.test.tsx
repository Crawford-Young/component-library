import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from '@/components/ui/week-calendar-view'

// #365: a resize never emits an inverted event. Each edge stops one slot (15 min) from the other;
// the ghost follows. Full-day window, so the column top is 00:00; happy-dom has no rects, so a
// pointer at clientY 0 is slot 0 and one far below is the last slot.
const EVENT: CalendarEvent = {
  id: 'r',
  title: 'Review',
  start: '2026-05-04T10:00:00',
  end: '2026-05-04T11:00:00',
}

function renderWeek(extra: Partial<WeekCalendarViewProps> = {}) {
  return render(
    <WeekCalendarView
      defaultWeekStart="2026-05-04"
      events={[EVENT]}
      hourStart={0}
      hourCount={24}
      {...extra}
    />,
  )
}

function drag(edge: 'start' | 'end', clientY: number): void {
  const handle = document.querySelector(`[data-resize="${edge}"]`) as Element
  fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
  fireEvent.pointerMove(handle, { clientY, clientX: 100 })
}

describe('WeekCalendarView resize clamp (#365)', () => {
  it('resize-end dragged above the start ends one slot after it', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize })
    drag('end', 0)
    const ghost = screen.getByTestId('ghost-event')
    expect(parseFloat(ghost.style.top)).toBeCloseTo((40 / 96) * 100)
    expect(parseFloat(ghost.style.height)).toBeCloseTo((1 / 96) * 100)
    fireEvent.pointerUp(document.querySelector('[data-resize="end"]') as Element)
    const resized = onEventResize.mock.calls[0][0] as CalendarEvent
    expect(resized.start).toBe('2026-05-04T10:00:00')
    expect(resized.end).toBe('2026-05-04T10:15:00')
  })

  it('resize-start dragged below the end starts one slot before it', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize })
    drag('start', 5000)
    const ghost = screen.getByTestId('ghost-event')
    expect(parseFloat(ghost.style.top)).toBeCloseTo((43 / 96) * 100)
    expect(parseFloat(ghost.style.height)).toBeCloseTo((1 / 96) * 100)
    fireEvent.pointerUp(document.querySelector('[data-resize="start"]') as Element)
    const resized = onEventResize.mock.calls[0][0] as CalendarEvent
    expect(resized.start).toBe('2026-05-04T10:45:00')
    expect(resized.end).toBe('2026-05-04T11:00:00')
  })

  it('an in-range resize is untouched', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize })
    drag('end', 5000)
    fireEvent.pointerUp(document.querySelector('[data-resize="end"]') as Element)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe('2026-05-05T00:00:00')
  })

  it('resize-start of an overnight event ending the next day is not clamped by its slot', () => {
    const onEventResize = vi.fn()
    renderWeek({
      onEventResize,
      events: [{ ...EVENT, start: '2026-05-04T22:00:00', end: '2026-05-05T02:00:00' }],
    })
    drag('start', 5000)
    fireEvent.pointerUp(document.querySelector('[data-resize="start"]') as Element)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).start).toBe('2026-05-04T23:45:00')
  })
})
