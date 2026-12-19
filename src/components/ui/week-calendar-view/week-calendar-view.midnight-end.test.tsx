import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { EventCreateForm } from './event-create-form'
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
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe(
      new Date('2026-05-05T00:00:00').toISOString(),
    )
  })

  it('a resize-end to a mid-day slot is unchanged', () => {
    const onEventResize = vi.fn()
    renderWeek({
      onEventResize,
      events: [{ id: 'd', title: 'Day', start: '2026-05-04T08:00:00', end: '2026-05-04T09:00:00' }],
      hourStart: 8,
      hourCount: 8,
      fixedWindow: true,
    })
    const handle = document.querySelector('[data-resize="end"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(handle, { clientY: 0, clientX: 100 })
    fireEvent.pointerUp(handle)
    // the window's first slot is 08:00, so the end lands on 08:15, after the 08:00 start
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe(
      new Date('2026-05-04T08:15:00').toISOString(),
    )
  })

  it('the resize-end ghost of a midnight-ending event reaches the column bottom', () => {
    renderWeek({ onEventResize: vi.fn() })
    const handle = document.querySelector('[data-resize="end"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    const ghost = screen.getByTestId('ghost-event')
    expect(parseFloat(ghost.style.top)).toBeCloseTo((88 / 96) * 100)
    expect(parseFloat(ghost.style.height)).toBeCloseTo((8 / 96) * 100)
  })

  it('a press-release on the end handle commits nothing for a midnight end', () => {
    const onEventResize = vi.fn()
    renderWeek({ onEventResize })
    const handle = document.querySelector('[data-resize="end"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    fireEvent.pointerUp(handle)
    expect(onEventResize).not.toHaveBeenCalled()
  })

  it('a same-day 00:00 to 00:10 event does not end at the bottom', () => {
    renderWeek({
      onEventResize: vi.fn(),
      events: [
        { id: 's', title: 'Short', start: '2026-05-04T00:00:00', end: '2026-05-04T00:10:00' },
      ],
    })
    const handle = document.querySelector('[data-resize="start"]') as Element
    fireEvent.pointerDown(handle, { clientY: 100, clientX: 100 })
    expect(parseFloat(screen.getByTestId('ghost-event').style.height)).toBeLessThan(5)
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

describe('EventCreateForm bottom slot (#360)', () => {
  const DAYS = [new Date('2026-05-04T00:00:00')]
  function renderForm(startSlot: number, onSubmit: (e: { start: string; end: string }) => void) {
    render(
      <EventCreateForm
        startSlot={startSlot}
        endSlot={96}
        date="2026-05-04"
        dayCount={1}
        days={DAYS}
        startDayIdx={0}
        currentDayIdx={0}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    )
  }

  it('a drag to the bottom slot emits the next day at T00:00:00 and says +1 day', () => {
    const onSubmit = vi.fn()
    renderForm(88, onSubmit)
    expect(screen.getByText('+1 day')).toBeInTheDocument()
    fireEvent.submit(screen.getByLabelText('Event title').closest('form') as HTMLFormElement)
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      start: '2026-05-04T22:00:00',
      end: '2026-05-05T00:00:00',
    })
  })

  it('a whole-day drag (slot 0 to 96) spans to the next midnight', () => {
    const onSubmit = vi.fn()
    renderForm(0, onSubmit)
    expect(screen.getByText('+1 day')).toBeInTheDocument()
    fireEvent.submit(screen.getByLabelText('Event title').closest('form') as HTMLFormElement)
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      start: '2026-05-04T00:00:00',
      end: '2026-05-05T00:00:00',
    })
  })

  const submitForm = (): void => {
    fireEvent.submit(screen.getByLabelText('Event title').closest('form') as HTMLFormElement)
  }

  it('focusing and blurring End without a change keeps a whole-day drag next-day', () => {
    const onSubmit = vi.fn()
    renderForm(0, onSubmit)
    const endHour = screen.getByRole('spinbutton', { name: 'End hour' })
    fireEvent.focus(endHour)
    fireEvent.blur(endHour)
    expect(screen.getByText('+1 day')).toBeInTheDocument()
    submitForm()
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      start: '2026-05-04T00:00:00',
      end: '2026-05-05T00:00:00',
    })
  })

  it('all-day on with a 22:00 to bottom drag keeps the end after the start', () => {
    const onSubmit = vi.fn()
    renderForm(88, onSubmit)
    fireEvent.click(screen.getByLabelText(/all.day/i))
    submitForm()
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      start: '2026-05-04T00:00:00',
      end: '2026-05-05T00:00:00',
    })
  })
})

describe('WeekCalendarView createRequest ending at the next midnight (#360)', () => {
  function submitRequest(start: string, end: string): CalendarEvent {
    const onEventCreate = vi.fn()
    const build = (createRequest: WeekCalendarViewProps['createRequest']) => (
      <WeekCalendarView
        defaultWeekStart="2026-05-03"
        events={[]}
        {...FULL_DAY}
        onEventCreate={onEventCreate}
        createRequest={createRequest}
      />
    )
    const { rerender } = render(build(null))
    rerender(build({ slot: { start, end } }))
    fireEvent.submit(screen.getByLabelText('Event title').closest('form') as HTMLFormElement)
    return onEventCreate.mock.calls[0][0] as CalendarEvent
  }

  it('a whole-day request keeps its 24 hours', () => {
    const created = submitRequest('2026-05-04T00:00:00', '2026-05-05T00:00:00')
    expect([created.start, created.end]).toEqual(['2026-05-04T00:00:00', '2026-05-05T00:00:00'])
  })

  it('a 22:00 to next midnight request keeps its end', () => {
    const created = submitRequest('2026-05-04T22:00:00', '2026-05-05T00:00:00')
    expect([created.start, created.end]).toEqual(['2026-05-04T22:00:00', '2026-05-05T00:00:00'])
  })
})
