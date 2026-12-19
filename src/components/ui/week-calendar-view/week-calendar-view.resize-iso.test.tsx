import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from '@/components/ui/week-calendar-view'

// #399: stored times are real instants (CLAUDE.md "Time semantics"), so a resize writes the moved
// edge as `toISOString()` and leaves the other edge as stored. Unit tests run in America/New_York
// (EDT, UTC-4 in May): 14:00Z is 10:00 local.
const Z_EVENT: CalendarEvent = {
  id: 'z',
  title: 'Review',
  start: '2026-05-04T14:00:00.000Z',
  end: '2026-05-04T15:00:00.000Z',
}
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

function resize(edge: 'start' | 'end', clientY: number): CalendarEvent {
  const onEventResize = vi.fn()
  render(
    <WeekCalendarView
      defaultWeekStart="2026-05-04"
      events={[Z_EVENT]}
      hourStart={0}
      hourCount={24}
      onEventResize={onEventResize}
    />,
  )
  const handle = document.querySelector(`[data-resize="${edge}"]`) as Element
  fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
  fireEvent.pointerMove(handle, { clientY, clientX: 100 })
  fireEvent.pointerUp(handle)
  return onEventResize.mock.calls[0]![0] as CalendarEvent
}

describe('WeekCalendarView resize writes instants (#399)', () => {
  it('a resize-end to the bottom slot: end is a toISOString instant, start as stored', () => {
    const resized = resize('end', 5000)
    expect(resized.start).toBe(Z_EVENT.start)
    expect(resized.end).toBe(new Date(2026, 4, 5, 0, 0).toISOString())
    expect(resized.end).toMatch(ISO_INSTANT)
  })

  it('a resize-end clamped to one slot after the start is an instant', () => {
    const resized = resize('end', 0)
    expect(resized.start).toBe(Z_EVENT.start)
    expect(resized.end).toBe('2026-05-04T14:15:00.000Z')
  })

  it('a resize-start to the top slot: start is a toISOString instant, end as stored', () => {
    const resized = resize('start', 0)
    expect(resized.start).toBe('2026-05-04T04:00:00.000Z')
    expect(resized.start).toMatch(ISO_INSTANT)
    expect(resized.end).toBe(Z_EVENT.end)
  })
})
