import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { GhostEventProps } from './ghost-event'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from '@/components/ui/week-calendar-view'

// Records every GhostEvent's props: a one-slot floor on its height hides an inverted span, so the
// ghost's slots are read from the props, not the DOM.
const ghostProps: GhostEventProps[] = []
vi.mock('./ghost-event', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./ghost-event')>()
  return {
    ...actual,
    GhostEvent: (props: GhostEventProps) => {
      ghostProps.push(props)
      return actual.GhostEvent(props)
    },
  }
})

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
    expect(resized.end).toBe(new Date('2026-05-04T10:15:00').toISOString())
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
    expect(resized.start).toBe(new Date('2026-05-04T10:45:00').toISOString())
    expect(resized.end).toBe('2026-05-04T11:00:00')
  })

  it('an in-range resize is untouched', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize })
    drag('end', 5000)
    fireEvent.pointerUp(document.querySelector('[data-resize="end"]') as Element)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe(
      new Date('2026-05-05T00:00:00').toISOString(),
    )
  })

  it('resize-start of an overnight event ending the next day is not clamped by its slot', () => {
    const onEventResize = vi.fn()
    renderWeek({
      onEventResize,
      events: [{ ...EVENT, start: '2026-05-04T22:00:00', end: '2026-05-05T02:00:00' }],
    })
    drag('start', 5000)
    fireEvent.pointerUp(document.querySelector('[data-resize="start"]') as Element)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).start).toBe(
      new Date('2026-05-04T23:45:00').toISOString(),
    )
  })

  it('the resize-end ghost follows the clamp', () => {
    ghostProps.length = 0
    renderWeek({ onEventResize: vi.fn() })
    drag('end', 0)
    const last = ghostProps[ghostProps.length - 1]
    expect([last.startSlot, last.endSlot]).toEqual([40, 41])
  })

  it('the resize-start ghost follows the clamp', () => {
    ghostProps.length = 0
    renderWeek({ onEventResize: vi.fn() })
    drag('start', 5000)
    const last = ghostProps[ghostProps.length - 1]
    expect([last.startSlot, last.endSlot]).toEqual([43, 44])
  })

  it('resize-end above a sub-slot start emits a full slot after it', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize, events: [{ ...EVENT, start: '2026-05-04T10:10:00' }] })
    drag('end', 0)
    fireEvent.pointerUp(document.querySelector('[data-resize="end"]') as Element)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe(
      new Date('2026-05-04T10:25:00').toISOString(),
    )
  })

  it('resize-start below a sub-slot end leaves at least a slot before it', () => {
    const onEventResize = vi.fn()
    renderWeek({
      onEventResize,
      events: [{ ...EVENT, start: '2026-05-04T09:00:00', end: '2026-05-04T10:10:00' }],
    })
    drag('start', 5000)
    fireEvent.pointerUp(document.querySelector('[data-resize="start"]') as Element)
    // One slot duration before the real end (#388), not the end's slot rounded down (09:45).
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).start).toBe(
      new Date('2026-05-04T09:55:00').toISOString(),
    )
  })

  it('resize-start of an event ending in the first slot stays on its day', () => {
    const onEventResize = vi.fn()
    renderWeek({
      onEventResize,
      events: [{ ...EVENT, start: '2026-05-04T00:00:00', end: '2026-05-04T00:10:00' }],
    })
    drag('start', 5000)
    fireEvent.pointerUp(document.querySelector('[data-resize="start"]') as Element)
    // clamped to the original start: no change (#392)
    expect(onEventResize).not.toHaveBeenCalled()
  })
})

// A press and release on the end handle of an event ending on a later day commits nothing, and the
// start handle's ghost runs to the column bottom.
describe('WeekCalendarView resize of an event ending on a later day (#365)', () => {
  const OVERNIGHT = { ...EVENT, start: '2026-05-04T22:00:00', end: '2026-05-05T02:00:00' }
  const MULTI_DAY = { ...EVENT, start: '2026-05-04T10:00:00', end: '2026-05-06T11:00:00' }

  it.each([
    ['overnight', OVERNIGHT],
    ['multi-day', MULTI_DAY],
  ])('a press-release on the %s end handle commits nothing', (_name, event) => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize, events: [event] })
    const handle = document.querySelector('[data-resize="end"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    fireEvent.pointerUp(handle)
    expect(onEventResize).not.toHaveBeenCalled()
  })

  it('the resize-start ghost of an overnight event runs to the column bottom', () => {
    ghostProps.length = 0
    renderWeek({ onEventResize: vi.fn(), events: [OVERNIGHT] })
    drag('start', 0)
    const last = ghostProps[ghostProps.length - 1]
    expect([last.startSlot, last.endSlot]).toEqual([0, 96])
  })
})
