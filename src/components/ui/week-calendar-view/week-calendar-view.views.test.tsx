import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as React from 'react'
import { createPortal } from 'react-dom'
import type {
  CalendarEvent,
  EventSelectionContext,
  LockedChangeContext,
} from '@/components/ui/calendar-event-chip'
import {
  WeekCalendarView,
  type WeekCalendarDayCount,
  type WeekCalendarViewProps as WeekProps,
} from './week-calendar-view'

// Wednesday 2026-05-06; its week's Sunday is 2026-05-03.
const WED = '2026-05-06'

const zeroRect = {
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
  width: 0,
  height: 0,
  x: 0,
  y: 0,
  toJSON: () => ({}),
} as DOMRect

function rect(left: number, right: number): DOMRect {
  return { ...zeroRect, left, right, x: left, width: right - left, bottom: 1000, height: 1000 }
}

function headerNames(): string[] {
  return within(screen.getByRole('region'))
    .getAllByRole('button')
    .map((b) => b.textContent ?? '')
    .filter((t) => /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d+$/.test(t))
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('dayCount', () => {
  it('accepts every count 1..7 as WeekCalendarDayCount', () => {
    const counts: WeekCalendarDayCount[] = [1, 2, 3, 4, 5, 6, 7]
    expect(counts).toHaveLength(7)
  })

  it('defaults to a 7-day Sunday-first week named "Week calendar"', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} />)
    expect(screen.getByRole('region', { name: 'Week calendar' })).toBeInTheDocument()
    expect(headerNames()).toEqual(['Sun 3', 'Mon 4', 'Tue 5', 'Wed 6', 'Thu 7', 'Fri 8', 'Sat 9'])
  })

  it('dayCount 7 still starts on the anchor week Sunday', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={7} />)
    expect(headerNames()[0]).toBe('Sun 3')
  })

  it('dayCount 1 shows only the anchor day, named "Day calendar", with day-step nav', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={1} />)
    expect(screen.getByRole('region', { name: 'Day calendar' })).toBeInTheDocument()
    expect(headerNames()).toEqual(['Wed 6'])
    expect(screen.getByRole('button', { name: 'Previous day' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next day' })).toBeInTheDocument()
  })

  it('dayCount 4 starts at the anchor itself and is named "4-day calendar"', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} />)
    expect(screen.getByRole('region', { name: '4-day calendar' })).toBeInTheDocument()
    expect(headerNames()).toEqual(['Wed 6', 'Thu 7', 'Fri 8', 'Sat 9'])
  })

  it('renders one column of drag cells per day', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[]}
        dayCount={3}
        hourCount={5}
        onEventCreate={vi.fn()}
      />,
    )
    expect(document.querySelectorAll('[data-drag-cell]')).toHaveLength(15)
  })

  it('steps the range by dayCount days with the nav bar', async () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} />)
    await userEvent.click(screen.getByRole('button', { name: 'Next 4 days' }))
    expect(headerNames()).toEqual(['Sun 10', 'Mon 11', 'Tue 12', 'Wed 13'])
    await userEvent.click(screen.getByRole('button', { name: 'Previous 4 days' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous 4 days' }))
    expect(headerNames()).toEqual(['Sat 2', 'Sun 3', 'Mon 4', 'Tue 5'])
  })

  it('shows only events inside the displayed range', () => {
    const evts: CalendarEvent[] = [
      { id: 'a', title: 'Monday thing', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
      {
        id: 'b',
        title: 'Thursday thing',
        start: '2026-05-07T09:00:00',
        end: '2026-05-07T10:00:00',
      },
    ]
    render(<WeekCalendarView defaultWeekStart={WED} events={evts} dayCount={2} />)
    expect(screen.queryByRole('button', { name: /monday thing/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /thursday thing/i })).toBeInTheDocument()
  })

  it('a nav select below 7 days starts the range at the chosen day and expands it', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={3} />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    expect(headerNames()).toEqual(['Wed 13', 'Thu 14', 'Fri 15'])
    expect(screen.getByRole('button', { name: 'Wed 13' })).toHaveAttribute('aria-pressed', 'true')
  })

  describe('onWeekChange below 7 days', () => {
    it('fires with the new range start Sunday when it changes', async () => {
      const onWeekChange = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onWeekChange={onWeekChange}
        />,
      )
      await userEvent.click(screen.getByRole('button', { name: 'Next 4 days' }))
      expect(onWeekChange).toHaveBeenCalledExactlyOnceWith('2026-05-10')
    })

    it('does not fire when the range start stays in the same week', async () => {
      const onWeekChange = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart="2026-05-03"
          events={[]}
          dayCount={3}
          onWeekChange={onWeekChange}
        />,
      )
      await userEvent.click(screen.getByRole('button', { name: 'Next 3 days' }))
      expect(headerNames()[0]).toBe('Wed 6')
      expect(onWeekChange).not.toHaveBeenCalled()
    })
  })

  describe('per-weekday windows follow the real weekday', () => {
    const UNIFORM = Array.from({ length: 7 }, () => ({ wake: 9, sleep: 17 }))
    // Friday (Sun-first index 5) stays up until 23.
    const NIGHT_OWL = UNIFORM.map((w, i) => (i === 5 ? { wake: 9, sleep: 23 } : w))

    it('shades a column by its own weekday window, not its column index', () => {
      // Range Fri 8 .. Sat 9: Friday fills the union (no shade), Saturday shades 17->23.
      render(
        <WeekCalendarView
          defaultWeekStart="2026-05-08"
          events={[]}
          dayCount={2}
          dayWindows={NIGHT_OWL}
        />,
      )
      const cols = [...document.querySelectorAll('[data-drag-cell]')]
        .map((c) => c.parentElement as HTMLElement)
        .filter((c, i, all) => all.indexOf(c) === i)
      expect(cols).toHaveLength(2)
      expect(cols[0].querySelectorAll('[data-testid="sleep-region"]')).toHaveLength(0)
      expect(cols[1].querySelectorAll('[data-testid="sleep-region"]')).toHaveLength(1)
    })

    it('a drag-create starting in a column sleep hours still opens the create form (#336)', () => {
      // Range Fri 8 .. Sat 9, grid 9..23 (14 rows). Row 10 (19:00) is awake on Friday only;
      // Saturday is asleep there (shaded) but the create still opens.
      render(
        <WeekCalendarView
          defaultWeekStart="2026-05-08"
          events={[]}
          dayCount={2}
          dayWindows={NIGHT_OWL}
          onEventCreate={vi.fn()}
        />,
      )
      const cells = document.querySelectorAll('[data-drag-cell]')
      expect(cells).toHaveLength(28)
      fireEvent.pointerDown(cells[14 + 10], { pointerId: 1, clientY: 0 })
      fireEvent.pointerUp(cells[14 + 10], { pointerId: 1 })
      expect(screen.getByLabelText('Event title')).toBeInTheDocument()
    })
  })

  it('Shift+drag-create across two columns of a 4-day view creates on each dragged day', async () => {
    const onCreate = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[]}
        dayCount={4}
        hourCount={14}
        onEventCreate={onCreate}
      />,
    )
    const cells = document.querySelectorAll('[data-drag-cell]')
    const thursdayCol = cells[14]?.parentElement
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this === thursdayCol ? rect(100, 200) : zeroRect
    })
    fireEvent.pointerDown(cells[0], { pointerId: 1, clientY: 0 })
    fireEvent.pointerMove(cells[0], { pointerId: 1, clientX: 150, clientY: 0, shiftKey: true })
    fireEvent.pointerUp(cells[0], { pointerId: 1, shiftKey: true })
    await userEvent.type(screen.getByLabelText('Event title'), 'Span')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onCreate).toHaveBeenCalledTimes(2)
    const [wed, thu] = onCreate.mock.calls.map((c) => c[0] as CalendarEvent)
    expect(new Date(wed.start).getDate()).toBe(6)
    expect(new Date(thu.start).getDate()).toBe(7)
    expect(new Date(thu.end).getDate()).toBe(7)
    expect(wed.recurrenceDays).toBeUndefined()
    expect(thu.recurrenceFrequency).toBeUndefined()
  })

  it('shift+drag recurrence-select maps columns to real weekdays below 7 days', () => {
    const onEdit = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        dayCount={3}
        events={[
          { id: 'r', title: 'Recur me', start: '2026-05-06T09:00:00', end: '2026-05-06T10:00:00' },
        ]}
        onEventEdit={onEdit}
      />,
    )
    const cells = document.querySelectorAll('[data-drag-cell]')
    const fridayCol = cells[28]?.parentElement
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this === fridayCol ? rect(200, 300) : zeroRect
    })
    const chip = screen.getByRole('button', { name: /recur me/i })
    fireEvent.pointerDown(chip, { clientY: 0, clientX: 10, shiftKey: true })
    fireEvent.pointerMove(chip, { clientY: 0, clientX: 250 })
    fireEvent.pointerUp(chip)
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'r', recurrenceDays: ['Wed', 'Thu', 'Fri'] }),
    )
  })
})

describe('date / onDateChange / hideNav', () => {
  it('a controlled date anchors the range and follows later changes', () => {
    const { rerender } = render(
      <WeekCalendarView date={new Date(2026, 4, 6)} events={[]} dayCount={2} />,
    )
    expect(headerNames()).toEqual(['Wed 6', 'Thu 7'])
    rerender(<WeekCalendarView date={new Date(2026, 4, 20)} events={[]} dayCount={2} />)
    expect(headerNames()).toEqual(['Wed 20', 'Thu 21'])
  })

  it('a controlled date wins over defaultWeekStart', () => {
    render(
      <WeekCalendarView defaultWeekStart="2026-01-01" date={new Date(2026, 4, 6)} events={[]} />,
    )
    expect(headerNames()[0]).toBe('Sun 3')
  })

  it('controlled: nav reports the requested date and source but leaves the range to the parent', async () => {
    const onDateChange = vi.fn()
    render(
      <WeekCalendarView
        date={new Date(2026, 4, 6)}
        events={[]}
        dayCount={3}
        onDateChange={onDateChange}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Next 3 days' }))
    expect(onDateChange).toHaveBeenCalledOnce()
    const [next, source] = onDateChange.mock.calls[0] as [Date, string]
    expect(next.getDate()).toBe(9)
    expect(source).toBe('next')
    expect(headerNames()).toEqual(['Wed 6', 'Thu 7', 'Fri 8'])
  })

  it('controlled: the nav bar shows the controlled date', () => {
    render(<WeekCalendarView date={new Date(2026, 4, 7)} events={[]} />)
    expect(screen.getByLabelText('Day')).toHaveValue('7')
    expect(screen.getByLabelText('Month')).toHaveValue('4')
  })

  it('uncontrolled: onDateChange fires and the range moves', async () => {
    const onDateChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[]}
        dayCount={1}
        onDateChange={onDateChange}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Previous day' }))
    expect(onDateChange).toHaveBeenCalledWith(expect.any(Date), 'prev')
    expect(headerNames()).toEqual(['Tue 5'])
  })

  it('hideNav removes the nav bar', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} hideNav />)
    expect(screen.queryByRole('button', { name: 'Next week' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Day')).not.toBeInTheDocument()
    expect(headerNames()).toHaveLength(7)
  })
})

describe('swipe navigation and touch-hold create', () => {
  const TOUCH = { pointerType: 'touch', pointerId: 7 } as const
  const FAKE: Parameters<typeof vi.useFakeTimers>[0] = {
    toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
  }

  function cells(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('[data-drag-cell]')]
  }
  function headerRow(): HTMLElement {
    return screen.getByRole('button', { name: 'Wed 6' }).parentElement as HTMLElement
  }
  function ghostCount(): number {
    return document.querySelectorAll('[data-testid="ghost-event"]').length
  }
  function useFakeClock(): void {
    vi.useRealTimers()
    vi.useFakeTimers(FAKE)
    vi.setSystemTime(new Date(2026, 4, 6, 12))
  }

  describe('touch-action', () => {
    it('below 7 days cells and the header row are pan-y so phones keep vertical scroll', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} />)
      expect(cells().every((c) => c.style.touchAction === 'pan-y')).toBe(true)
      expect(headerRow().style.touchAction).toBe('pan-y')
    })

    it('the default 7-day week sets no touch-action', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
      expect(cells().every((c) => c.style.touchAction === '')).toBe(true)
      expect(headerRow().style.touchAction).toBe('')
    })

    it('swipeNavigation off with onEventCreate makes cells touch-action none (touch drag)', () => {
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          swipeNavigation={false}
          onEventCreate={vi.fn()}
        />,
      )
      expect(cells().every((c) => c.style.touchAction === 'none')).toBe(true)
      expect(headerRow().style.touchAction).toBe('')
    })

    it('swipeNavigation off without onEventCreate leaves cells alone', () => {
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          swipeNavigation={false}
          hourCount={2}
        />,
      )
      expect(cells().every((c) => c.style.touchAction === '')).toBe(true)
    })
  })

  describe('swipe', () => {
    it('a leftward touch swipe on a cell steps forward by dayCount', () => {
      const onDateChange = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onDateChange={onDateChange}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 300, clientY: 100 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 240, clientY: 110 })
      expect(headerNames()).toEqual(['Sun 10', 'Mon 11', 'Tue 12', 'Wed 13'])
      expect(onDateChange).toHaveBeenCalledWith(expect.any(Date), 'next')
    })

    it('a rightward touch swipe on the header row steps back by dayCount', () => {
      const onDateChange = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={2}
          onDateChange={onDateChange}
        />,
      )
      const header = screen.getByRole('button', { name: 'Wed 6' })
      fireEvent.pointerDown(header, { ...TOUCH, clientX: 100, clientY: 20 })
      fireEvent.pointerUp(header, { ...TOUCH, clientX: 160, clientY: 20 })
      expect(headerNames()).toEqual(['Mon 4', 'Tue 5'])
      expect(onDateChange).toHaveBeenCalledWith(expect.any(Date), 'prev')
    })

    it.each([
      ['too short', 40, 0],
      ['too vertical', 60, 40],
    ])('ignores a %s gesture', (_name, dx, dy) => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} />)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 300, clientY: 100 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 300 - dx, clientY: 100 + dy })
      expect(headerNames()[0]).toBe('Wed 6')
    })

    it('ignores a release from a different pointer', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} />)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 300, clientY: 100 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, pointerId: 8, clientX: 100, clientY: 100 })
      expect(headerNames()[0]).toBe('Wed 6')
    })

    it('ignores a mouse drag', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} />)
      const opts = { pointerType: 'mouse', pointerId: 1 }
      fireEvent.pointerDown(cells()[0], { ...opts, clientX: 300, clientY: 100 })
      fireEvent.pointerUp(cells()[0], { ...opts, clientX: 100, clientY: 100 })
      expect(headerNames()[0]).toBe('Wed 6')
    })

    it('a pointercancel (browser took the gesture) drops the swipe', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} />)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 300, clientY: 100 })
      fireEvent.pointerCancel(cells()[0], TOUCH)
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 100, clientY: 100 })
      expect(headerNames()[0]).toBe('Wed 6')
    })

    it('does nothing with swipeNavigation off or at 7 days', () => {
      const { unmount } = render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          swipeNavigation={false}
        />,
      )
      const header = screen.getByRole('button', { name: 'Wed 6' })
      fireEvent.pointerDown(header, { ...TOUCH, clientX: 300, clientY: 20 })
      fireEvent.pointerUp(header, { ...TOUCH, clientX: 100, clientY: 20 })
      expect(headerNames()[0]).toBe('Wed 6')
      unmount()
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} />)
      const sun = screen.getByRole('button', { name: 'Sun 3' })
      fireEvent.pointerDown(sun, { ...TOUCH, clientX: 300, clientY: 20 })
      fireEvent.pointerUp(sun, { ...TOUCH, clientX: 100, clientY: 20 })
      expect(headerNames()[0]).toBe('Sun 3')
    })
  })

  describe('touch-hold create (swipe active)', () => {
    it('a touch press only starts creating after a 250ms hold, then the drag creates', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(ghostCount()).toBe(0)
      act(() => vi.advanceTimersByTime(249))
      expect(ghostCount()).toBe(0)
      act(() => vi.advanceTimersByTime(1))
      expect(ghostCount()).toBe(1)
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(screen.getByLabelText('Event title')).toBeInTheDocument()
    })

    it('a touch hold-create inside sleep hours opens the create form (#336)', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={1}
          hourStart={0}
          hourCount={24}
          sleepEnabled
          sleepStart={23}
          sleepEnd={7}
          onEventCreate={vi.fn()}
        />,
      )
      // Day view, row 2 = 2 AM: inside the 23->7 sleep band.
      fireEvent.pointerDown(cells()[2], { ...TOUCH, clientX: 10, clientY: 10 })
      act(() => vi.advanceTimersByTime(250))
      fireEvent.pointerUp(cells()[2], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(screen.getByLabelText('Event title')).toBeInTheDocument()
    })

    it('once armed, a far horizontal release still creates instead of swiping', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 300, clientY: 10 })
      act(() => vi.advanceTimersByTime(250))
      fireEvent.pointerMove(cells()[0], { ...TOUCH, clientX: 100, clientY: 10 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 100, clientY: 10 })
      expect(headerNames()[0]).toBe('Wed 6')
      expect(screen.getByLabelText('Event title')).toBeInTheDocument()
    })

    it('moving more than 10px before the hold cancels the create', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerMove(cells()[0], { ...TOUCH, clientX: 15, clientY: 15 })
      act(() => vi.advanceTimersByTime(100))
      fireEvent.pointerMove(cells()[0], { ...TOUCH, clientX: 10, clientY: 22 })
      act(() => vi.advanceTimersByTime(300))
      expect(ghostCount()).toBe(0)
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 22 })
      expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()
    })

    it('a move from another pointer does not cancel the pending create', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerMove(cells()[0], { ...TOUCH, pointerId: 9, clientX: 200, clientY: 200 })
      act(() => vi.advanceTimersByTime(250))
      expect(ghostCount()).toBe(1)
    })

    it('lifting before the hold cancels the create', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      act(() => vi.advanceTimersByTime(500))
      expect(ghostCount()).toBe(0)
      expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()
    })

    it.each([
      ['a second finger cancels a still-pending press', false, 0],
      ['a primary press replaces one whose release was missed', true, 1],
    ])('%s', (_name, isPrimary, ghosts) => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerDown(cells()[0], {
        ...TOUCH,
        pointerId: 9,
        isPrimary,
        clientX: 10,
        clientY: 10,
      })
      act(() => vi.advanceTimersByTime(250))
      expect(ghostCount()).toBe(ghosts)
    })

    it('pointercancel drops a pending or armed create', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerCancel(cells()[0], TOUCH)
      act(() => vi.advanceTimersByTime(250))
      expect(ghostCount()).toBe(0)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      act(() => vi.advanceTimersByTime(250))
      expect(ghostCount()).toBe(1)
      fireEvent.pointerCancel(cells()[0], TOUCH)
      expect(ghostCount()).toBe(0)
    })

    it('blocks native touch scrolling only while a held create is armed', () => {
      useFakeClock()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      const touchmove = (): Event => {
        const ev = new Event('touchmove', { bubbles: true, cancelable: true })
        cells()[0].dispatchEvent(ev)
        return ev
      }
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(touchmove().defaultPrevented).toBe(false)
      act(() => vi.advanceTimersByTime(250))
      expect(touchmove().defaultPrevented).toBe(true)
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(touchmove().defaultPrevented).toBe(false)
    })

    it('unmounting clears a pending hold timer', () => {
      useFakeClock()
      const { unmount } = render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      unmount()
      expect(vi.getTimerCount()).toBe(0)
    })

    it('a mouse press still creates immediately below 7 days', () => {
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { pointerType: 'mouse', pointerId: 1, clientY: 0 })
      expect(ghostCount()).toBe(1)
    })

    it('with swipeNavigation off a touch press creates immediately', () => {
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[]}
          dayCount={4}
          swipeNavigation={false}
          onEventCreate={vi.fn()}
        />,
      )
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(ghostCount()).toBe(1)
    })
  })
})

describe('multi-select', () => {
  const ALPHA: CalendarEvent = {
    id: 'a',
    title: 'Alpha',
    start: '2026-05-06T09:00:00',
    end: '2026-05-06T10:00:00',
  }
  const BRAVO: CalendarEvent = {
    id: 'b',
    title: 'Bravo',
    start: '2026-05-07T11:00:00',
    end: '2026-05-07T12:00:00',
  }
  const CHARLIE: CalendarEvent = {
    id: 'c',
    title: 'Charlie',
    start: '2026-05-08T13:00:00',
    end: '2026-05-08T14:00:00',
    locked: true,
  }
  const RECUR: CalendarEvent = {
    id: 'r',
    title: 'Recurring',
    start: '2026-05-06T15:00:00',
    end: '2026-05-06T16:00:00',
    recurrenceDays: ['Wed', 'Thu'],
    recurrenceFrequency: 'weekly',
  }
  const EVENTS = [ALPHA, BRAVO, CHARLIE]

  function chip(name: string, index = 0): HTMLElement {
    return screen.getAllByRole('button', { name: new RegExp(`^${name}`) })[index]
  }
  function ctrlClick(el: HTMLElement): void {
    fireEvent.click(el, { ctrlKey: true })
  }
  function local(y: number, mo: number, d: number, h: number): string {
    return new Date(y, mo, d, h, 0).toISOString()
  }
  function columnIndexOf(el: HTMLElement): number {
    const cols = [...document.querySelectorAll('[data-drag-cell]')]
      .map((c) => c.parentElement as HTMLElement)
      .filter((c, i, all) => all.indexOf(c) === i)
    return cols.findIndex((c) => c.contains(el))
  }

  function Toolbar(ctx: EventSelectionContext): React.ReactNode {
    return (
      <>
        <span>{ctx.selectedEvents.map((e) => e.title).join(' + ')}</span>
        <button type="button" onClick={() => ctx.moveByDays(1)}>
          Move later
        </button>
        <button type="button" onClick={ctx.deleteSelected}>
          Delete all
        </button>
        <button type="button" onClick={() => ctx.editSelected({ color: 'red' })}>
          Paint red
        </button>
        <button type="button" onClick={ctx.clear}>
          Done
        </button>
      </>
    )
  }

  it('is off without selection props: Ctrl+click opens the popover and selects nothing', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={EVENTS} dayCount={4} />)
    ctrlClick(chip('Alpha'))
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    expect(chip('Alpha')).not.toHaveAccessibleName(/selected/)
    expect(screen.getByRole('dialog', { name: 'Alpha' })).toBeInTheDocument()
  })

  it('Ctrl+click selects; the toolbar shows above the day headers with the selected events', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        selectionToolbar={Toolbar}
      />,
    )
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    ctrlClick(chip('Alpha'))
    ctrlClick(chip('Bravo'))
    const toolbar = screen.getByRole('toolbar', { name: 'Selected events' })
    expect(toolbar).toHaveTextContent('Alpha + Bravo')
    expect(chip('Alpha')).toHaveAccessibleName(/, selected$/)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const header = screen.getByRole('button', { name: 'Wed 6' })
    expect(toolbar.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const nav = screen.getByRole('button', { name: 'Next 4 days' })
    expect(nav.compareDocumentPosition(toolbar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    ctrlClick(chip('Alpha'))
    expect(toolbar).toHaveTextContent('Bravo')
  })

  it('Escape clears the selection', () => {
    const onChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        defaultSelectedEventIds={['a']}
        onSelectedEventIdsChange={onChange}
        selectionToolbar={Toolbar}
      />,
    )
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    expect(onChange).toHaveBeenCalledWith([])
  })

  it('a click on an empty grid cell clears the selection', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        defaultSelectedEventIds={['a', 'b']}
        selectionToolbar={Toolbar}
      />,
    )
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
    fireEvent.pointerDown(document.querySelector('[data-drag-cell]')!, { pointerId: 1 })
    fireEvent.pointerUp(document.querySelector('[data-drag-cell]')!, { pointerId: 1 })
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  function tap(target: HTMLElement): void {
    fireEvent.pointerDown(target, { pointerType: 'touch' })
    fireEvent.pointerUp(target, { pointerType: 'touch' })
    fireEvent.click(target)
  }

  it('a tap still opens an event when fixed selected ids only highlight', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        selectedEventIds={['a']}
      />,
    )
    tap(chip('Bravo'))
    expect(screen.getByRole('dialog', { name: 'Bravo' })).toBeInTheDocument()
  })

  it('a tap asks the owner of controlled selected ids to add the event', () => {
    const onChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        selectedEventIds={['a']}
        onSelectedEventIdsChange={onChange}
      />,
    )
    tap(chip('Bravo'))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(['a', 'b'])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('while a selection exists, a tap adds or removes an event; otherwise it opens it', () => {
    const onChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        defaultSelectedEventIds={['a']}
        onSelectedEventIdsChange={onChange}
      />,
    )
    tap(chip('Bravo'))
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b'])
    tap(chip('Alpha'))
    expect(onChange).toHaveBeenLastCalledWith(['b'])
    tap(chip('Bravo'))
    expect(onChange).toHaveBeenLastCalledWith([])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    tap(chip('Bravo'))
    expect(onChange).toHaveBeenCalledTimes(3)
    expect(screen.getByRole('dialog', { name: 'Bravo' })).toBeInTheDocument()
  })

  it('a tap opens an event again once the only selected one is deleted', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    try {
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={EVENTS}
          dayCount={4}
          defaultSelectedEventIds={[]}
          onEventDelete={vi.fn()}
        />,
      )
      tap(chip('Alpha'))
      fireEvent.pointerDown(chip('Alpha'), { pointerType: 'touch' })
      act(() => vi.advanceTimersByTime(500))
      fireEvent.pointerUp(chip('Alpha'), { pointerType: 'touch' })
      expect(chip('Alpha')).toHaveAccessibleName(/, selected$/)
      act(() => vi.advanceTimersByTime(500))
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Alpha' })).getByRole('button', {
          name: 'Delete',
        }),
      )
      tap(chip('Bravo'))
      expect(screen.getByRole('dialog', { name: 'Bravo' })).toBeInTheDocument()
      expect(chip('Bravo')).not.toHaveAccessibleName(/selected/)
    } finally {
      vi.useRealTimers()
    }
  })

  it('a tap opens an event again once a resync drops the only selected one', () => {
    const view = (events: CalendarEvent[], resyncToken: number): React.ReactElement => (
      <WeekCalendarView
        defaultWeekStart={WED}
        events={events}
        resyncToken={resyncToken}
        dayCount={4}
        defaultSelectedEventIds={['a']}
      />
    )
    const { rerender } = render(view(EVENTS, 1))
    rerender(view([BRAVO, CHARLIE], 2))
    tap(chip('Bravo'))
    expect(screen.getByRole('dialog', { name: 'Bravo' })).toBeInTheDocument()
    expect(chip('Bravo')).not.toHaveAccessibleName(/selected/)
  })

  it('while a selection exists, a tap on an all-day event still fires onEventClick', () => {
    const onChange = vi.fn()
    const onEventClick = vi.fn()
    const holiday: CalendarEvent = {
      id: 'h',
      title: 'Holiday',
      start: '2026-05-07T00:00:00',
      end: '2026-05-08T00:00:00',
      allDay: true,
    }
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[...EVENTS, holiday]}
        dayCount={4}
        defaultSelectedEventIds={['a']}
        onSelectedEventIdsChange={onChange}
        onEventClick={onEventClick}
      />,
    )
    tap(chip('Holiday'))
    expect(onEventClick).toHaveBeenCalledExactlyOnceWith(
      holiday,
      expect.objectContaining({ source: holiday }),
    )
    expect(onChange).not.toHaveBeenCalled()
  })

  it('while a selection exists, a tap on either piece of an overnight event toggles the event', () => {
    const onChange = vi.fn()
    const night: CalendarEvent = {
      id: 'n',
      title: 'Night shift',
      start: '2026-05-07T20:00:00',
      end: '2026-05-08T09:00:00',
    }
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[ALPHA, night]}
        dayCount={4}
        defaultSelectedEventIds={['a']}
        onSelectedEventIdsChange={onChange}
      />,
    )
    expect(screen.getAllByRole('button', { name: /^Night shift/ })).toHaveLength(2)
    tap(chip('Night shift', 1))
    expect(onChange).toHaveBeenLastCalledWith(['a', 'n'])
    tap(chip('Night shift', 0))
    expect(onChange).toHaveBeenLastCalledWith(['a'])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('controlled ids drive the chips; toggles only report', () => {
    const onChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        selectedEventIds={['b']}
        onSelectedEventIdsChange={onChange}
      />,
    )
    expect(chip('Bravo')).toHaveAccessibleName(/, selected$/)
    ctrlClick(chip('Alpha'))
    expect(onChange).toHaveBeenCalledWith(['b', 'a'])
    expect(chip('Alpha')).not.toHaveAccessibleName(/selected/)
  })

  it('a recurrence instance selects its base event id, marking every instance', () => {
    const onChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[RECUR]}
        dayCount={4}
        onSelectedEventIdsChange={onChange}
      />,
    )
    ctrlClick(chip('Recurring', 1))
    expect(onChange).toHaveBeenCalledWith(['r'])
    expect(chip('Recurring', 0)).toHaveAccessibleName(/, selected$/)
    expect(chip('Recurring', 1)).toHaveAccessibleName(/, selected$/)
  })

  it('moveByDays shifts every selected event by local days as real instants', async () => {
    const onMove = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        defaultSelectedEventIds={['a', 'b']}
        selectionToolbar={Toolbar}
        onEventMove={onMove}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Move later' }))
    expect(onMove).toHaveBeenCalledTimes(2)
    expect(onMove).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a', start: local(2026, 4, 7, 9), end: local(2026, 4, 7, 10) }),
    )
    expect(onMove).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'b',
        start: local(2026, 4, 8, 11),
        end: local(2026, 4, 8, 12),
      }),
    )
    expect(columnIndexOf(chip('Alpha'))).toBe(1)
    expect(columnIndexOf(chip('Bravo'))).toBe(2)
  })

  it('deleteSelected removes every selected unlocked event once and closes the toolbar', async () => {
    const onDelete = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        defaultSelectedEventIds={['a', 'b', 'c']}
        selectionToolbar={Toolbar}
        onEventDelete={onDelete}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Delete all' }))
    expect(onDelete).toHaveBeenCalledTimes(2)
    expect(onDelete).toHaveBeenCalledWith(ALPHA)
    expect(onDelete).toHaveBeenCalledWith(BRAVO)
    expect(screen.queryByRole('button', { name: /^Alpha/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Charlie/ })).toBeInTheDocument()
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  it('editSelected patches every selected event', async () => {
    const onEdit = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        defaultSelectedEventIds={['a', 'b']}
        selectionToolbar={Toolbar}
        onEventEdit={onEdit}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Paint red' }))
    expect(onEdit).toHaveBeenCalledTimes(2)
    expect(onEdit).toHaveBeenCalledWith({ ...ALPHA, color: 'red' })
    expect(onEdit).toHaveBeenCalledWith({ ...BRAVO, color: 'red' })
    expect(chip('Alpha').parentElement?.className).toContain('bg-event-red')
  })

  it('ctx.clear empties the selection', async () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={EVENTS}
        dayCount={4}
        defaultSelectedEventIds={['a']}
        selectionToolbar={Toolbar}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  describe('group drag', () => {
    // dayCount 4 from Wed, hours 8..22, 56px/hour → 14px per 15-min slot; Thursday is x 100..200.
    function mockThursday(): void {
      const thursdayCol = document.querySelectorAll('[data-drag-cell]')[14]?.parentElement
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        return this === thursdayCol ? rect(100, 200) : zeroRect
      })
    }
    function dragAlphaToThursdayTen(): void {
      const el = chip('Alpha')
      fireEvent.pointerDown(el, { clientX: 10, clientY: 56 })
      fireEvent.pointerMove(el, { clientX: 150, clientY: 112 })
      expect(document.querySelectorAll('[data-testid="ghost-event"]')).toHaveLength(1)
      fireEvent.pointerUp(el, { clientX: 150, clientY: 112 })
    }

    it('moves every unlocked selected event by the dragged day and minute delta', () => {
      const onMove = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={EVENTS}
          dayCount={4}
          defaultSelectedEventIds={['a', 'b', 'c']}
          onEventMove={onMove}
        />,
      )
      mockThursday()
      dragAlphaToThursdayTen()
      expect(onMove).toHaveBeenCalledTimes(2)
      expect(onMove).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'a', start: local(2026, 4, 7, 10) }),
      )
      expect(onMove).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'b',
          start: local(2026, 4, 8, 12),
          end: local(2026, 4, 8, 13),
        }),
      )
      expect(columnIndexOf(chip('Bravo'))).toBe(2)
      expect(columnIndexOf(chip('Charlie'))).toBe(2)
    })

    it('moves only the dragged event when it is the sole selection', () => {
      const onMove = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={EVENTS}
          dayCount={4}
          defaultSelectedEventIds={['a']}
          onEventMove={onMove}
        />,
      )
      mockThursday()
      dragAlphaToThursdayTen()
      expect(onMove).toHaveBeenCalledOnce()
    })

    it('moves only the dragged event when it is not in the selection', () => {
      const onMove = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[...EVENTS, { ...RECUR, recurrenceDays: undefined }]}
          dayCount={4}
          defaultSelectedEventIds={['b', 'r']}
          onEventMove={onMove}
        />,
      )
      mockThursday()
      dragAlphaToThursdayTen()
      expect(onMove).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 'a' }))
    })
  })

  describe('confirmLockedChange', () => {
    type Confirm = (ctx: LockedChangeContext) => boolean | Promise<boolean>
    const yes = (): boolean => true
    const no = (): boolean => false
    const ids = (fn: ReturnType<typeof vi.fn>): string[] =>
      fn.mock.calls.map((c) => (c[0] as CalendarEvent).id)
    function deferred(): { confirm: Confirm; answer: (ok: boolean) => Promise<void> } {
      let resolve: (ok: boolean) => void = () => {}
      return {
        confirm: () =>
          new Promise<boolean>((r) => {
            resolve = r
          }),
        answer: async (ok) => {
          await act(async () => resolve(ok))
        },
      }
    }
    function mockThursday(): void {
      const thursdayCol = document.querySelectorAll('[data-drag-cell]')[14]?.parentElement
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        return this === thursdayCol ? rect(100, 200) : zeroRect
      })
    }
    // Press at 9:00 (y 56), release on Thursday 10:00 (x 150, y 112).
    function dragToThursdayTen(el: HTMLElement, shiftKey = false): void {
      fireEvent.pointerDown(el, { clientX: 10, clientY: 56, shiftKey })
      fireEvent.pointerMove(el, { clientX: 150, clientY: 112 })
      fireEvent.pointerUp(el, { clientX: 150, clientY: 112 })
    }
    function cluster(name: string): HTMLElement {
      return chip(name).parentElement!
    }

    describe('toolbar actions', () => {
      function renderToolbar(confirm?: Confirm, ids = ['a', 'c']) {
        const handlers = { onEventMove: vi.fn(), onEventDelete: vi.fn(), onEventEdit: vi.fn() }
        render(
          <WeekCalendarView
            defaultWeekStart={WED}
            events={EVENTS}
            dayCount={4}
            defaultSelectedEventIds={ids}
            selectionToolbar={(ctx) => (
              <>
                {Toolbar(ctx)}
                <button type="button" onClick={() => ctx.editSelected({ locked: false })}>
                  Unlock all
                </button>
              </>
            )}
            confirmLockedChange={confirm}
            {...handlers}
          />,
        )
        return handlers
      }
      const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

      it('absent: moveByDays and editSelected skip locked events, an unlock patch included', async () => {
        const h = renderToolbar()
        await click('Move later')
        await click('Paint red')
        await click('Unlock all')
        expect(ids(h.onEventMove)).toEqual(['a'])
        expect(ids(h.onEventEdit)).toEqual(['a', 'a'])
        expect(columnIndexOf(chip('Charlie'))).toBe(2)
        expect(chip('Charlie')).toHaveAccessibleName(/, locked/)
      })

      it('true: every action reaches locked events; the prop names the action', async () => {
        const confirm = vi.fn<Confirm>(yes)
        const h = renderToolbar(confirm)
        await click('Move later')
        expect(confirm).toHaveBeenLastCalledWith({ action: 'move', events: [CHARLIE] })
        expect(ids(h.onEventMove)).toEqual(['a', 'c'])
        expect(columnIndexOf(chip('Charlie'))).toBe(3)
        await click('Paint red')
        expect(confirm).toHaveBeenLastCalledWith(
          expect.objectContaining({
            action: 'edit',
            events: [expect.objectContaining({ id: 'c' })],
          }),
        )
        expect(ids(h.onEventEdit)).toEqual(['a', 'c'])
        await click('Delete all')
        expect(confirm).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'delete' }))
        expect(ids(h.onEventDelete)).toEqual(['a', 'c'])
        expect(screen.queryByRole('button', { name: /^Charlie/ })).not.toBeInTheDocument()
      })

      it('false: actions reach only the unlocked events', async () => {
        const h = renderToolbar(no)
        await click('Move later')
        await click('Unlock all')
        await click('Delete all')
        expect(ids(h.onEventMove)).toEqual(['a'])
        expect(ids(h.onEventEdit)).toEqual(['a'])
        expect(ids(h.onEventDelete)).toEqual(['a'])
        expect(chip('Charlie')).toHaveAccessibleName(/, locked/)
        expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
      })

      it('async: nothing changes until the answer, then the answer applies', async () => {
        const d = deferred()
        const h = renderToolbar(d.confirm)
        await click('Delete all')
        expect(h.onEventDelete).not.toHaveBeenCalled()
        expect(screen.getByRole('toolbar')).toBeInTheDocument()
        expect(chip('Alpha')).toBeInTheDocument()
        await d.answer(true)
        expect(ids(h.onEventDelete)).toEqual(['a', 'c'])
        expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
      })

      it('never asks for an unlocked-only selection', async () => {
        const confirm = vi.fn<Confirm>(no)
        const h = renderToolbar(confirm, ['a', 'b'])
        await click('Move later')
        expect(confirm).not.toHaveBeenCalled()
        expect(ids(h.onEventMove)).toEqual(['a', 'b'])
      })
    })

    describe('single drag-move', () => {
      function renderDrag(confirm?: Confirm) {
        const onMove = vi.fn()
        render(
          <WeekCalendarView
            defaultWeekStart={WED}
            events={EVENTS}
            dayCount={4}
            onEventMove={onMove}
            confirmLockedChange={confirm}
          />,
        )
        mockThursday()
        return onMove
      }

      it('absent: a locked chip does not start a drag', () => {
        const onMove = renderDrag()
        dragToThursdayTen(chip('Charlie'))
        expect(onMove).not.toHaveBeenCalled()
        expect(columnIndexOf(chip('Charlie'))).toBe(2)
      })

      it('true: a locked chip drags and moves after confirming', () => {
        const confirm = vi.fn<Confirm>(yes)
        const onMove = renderDrag(confirm)
        dragToThursdayTen(chip('Charlie'))
        expect(confirm).toHaveBeenCalledExactlyOnceWith({ action: 'move', events: [CHARLIE] })
        expect(onMove).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ id: 'c', start: new Date(2026, 4, 7, 10, 0).toISOString() }),
        )
        expect(columnIndexOf(chip('Charlie'))).toBe(1)
      })

      it('false: the locked event stays put', () => {
        const onMove = renderDrag(no)
        dragToThursdayTen(chip('Charlie'))
        expect(onMove).not.toHaveBeenCalled()
        expect(columnIndexOf(chip('Charlie'))).toBe(2)
      })

      it('async: the move lands only after the answer resolves', async () => {
        const d = deferred()
        const onMove = renderDrag(d.confirm)
        dragToThursdayTen(chip('Charlie'))
        expect(onMove).not.toHaveBeenCalled()
        expect(columnIndexOf(chip('Charlie'))).toBe(2)
        await d.answer(true)
        expect(onMove).toHaveBeenCalledOnce()
        expect(columnIndexOf(chip('Charlie'))).toBe(1)
      })

      it('an unlocked drag never asks', () => {
        const confirm = vi.fn<Confirm>(no)
        const onMove = renderDrag(confirm)
        dragToThursdayTen(chip('Alpha'))
        expect(confirm).not.toHaveBeenCalled()
        expect(onMove).toHaveBeenCalledOnce()
      })
    })

    describe('group drag', () => {
      function renderGroup(confirm: Confirm) {
        const onMove = vi.fn()
        render(
          <WeekCalendarView
            defaultWeekStart={WED}
            events={EVENTS}
            dayCount={4}
            defaultSelectedEventIds={['a', 'b', 'c']}
            onEventMove={onMove}
            confirmLockedChange={confirm}
          />,
        )
        mockThursday()
        return onMove
      }

      it('true: the locked selected event follows the dragged one', () => {
        const confirm = vi.fn<Confirm>(yes)
        const onMove = renderGroup(confirm)
        dragToThursdayTen(chip('Alpha'))
        expect(confirm).toHaveBeenCalledExactlyOnceWith({ action: 'move', events: [CHARLIE] })
        expect(ids(onMove)).toEqual(['a', 'b', 'c'])
        expect(onMove).toHaveBeenCalledWith(
          expect.objectContaining({ id: 'c', start: local(2026, 4, 9, 14) }),
        )
      })

      it('false: a dragged locked event stays while the unlocked ones follow it', () => {
        const onMove = renderGroup(no)
        dragToThursdayTen(chip('Charlie'))
        expect(ids(onMove)).toEqual(['a', 'b'])
        expect(columnIndexOf(chip('Charlie'))).toBe(2)
        expect(onMove).toHaveBeenCalledWith(
          expect.objectContaining({ id: 'a', start: local(2026, 4, 5, 6) }),
        )
      })
    })

    describe('resize and recurrence-select', () => {
      function renderLocked(confirm: Confirm | undefined, extra: Partial<WeekProps> = {}) {
        const handlers = { onEventResize: vi.fn(), onEventEdit: vi.fn() }
        render(
          <WeekCalendarView
            defaultWeekStart={WED}
            events={[CHARLIE]}
            dayCount={4}
            confirmLockedChange={confirm}
            {...handlers}
            {...extra}
          />,
        )
        return handlers
      }
      function resizeEnd(): void {
        const strip = document.querySelector('[data-resize="end"]')!
        fireEvent.pointerDown(strip, { pointerId: 1 })
        fireEvent.pointerMove(strip, { pointerId: 1, clientY: 300 })
        fireEvent.pointerUp(strip, { pointerId: 1 })
      }

      it('absent: a locked chip has no resize strips', () => {
        renderLocked(undefined)
        expect(document.querySelector('[data-resize="end"]')).not.toBeInTheDocument()
      })

      it('true: a locked resize asks as an edit and lands', () => {
        const confirm = vi.fn<Confirm>(yes)
        const h = renderLocked(confirm)
        resizeEnd()
        expect(confirm).toHaveBeenCalledExactlyOnceWith({ action: 'edit', events: [CHARLIE] })
        expect(h.onEventResize).toHaveBeenCalledOnce()
      })

      it('false: a locked resize is a no-op', () => {
        const h = renderLocked(no)
        resizeEnd()
        expect(h.onEventResize).not.toHaveBeenCalled()
      })

      it('a start-edge resize is gated the same way', () => {
        const h = renderLocked(no)
        const strip = document.querySelector('[data-resize="start"]')!
        fireEvent.pointerDown(strip, { pointerId: 1 })
        fireEvent.pointerUp(strip, { pointerId: 1 })
        expect(h.onEventResize).not.toHaveBeenCalled()
      })

      it('shift+drag recurrence-select on a locked event asks as an edit', () => {
        const confirm = vi.fn<Confirm>(no)
        const h = renderLocked(confirm)
        const el = chip('Charlie')
        fireEvent.pointerDown(el, { clientX: 10, clientY: 56, shiftKey: true })
        fireEvent.pointerUp(el, { clientX: 10, clientY: 56 })
        expect(confirm).toHaveBeenCalledExactlyOnceWith({ action: 'edit', events: [CHARLIE] })
        expect(h.onEventEdit).not.toHaveBeenCalled()
      })
    })

    describe('single chip edit and delete', () => {
      const LOCKED_RECUR: CalendarEvent = { ...RECUR, locked: true }
      function renderChips(confirm?: Confirm) {
        const handlers = { onEventEdit: vi.fn(), onEventDelete: vi.fn() }
        render(
          <WeekCalendarView
            defaultWeekStart={WED}
            events={[...EVENTS, LOCKED_RECUR]}
            dayCount={4}
            confirmLockedChange={confirm}
            {...handlers}
          />,
        )
        return handlers
      }
      async function quickEditSave(name: string, index = 0): Promise<void> {
        const root = screen.getAllByRole('button', { name: new RegExp(`^${name}`) })[index]
        await userEvent.click(
          within(root.parentElement!).getByRole('button', { name: 'Quick edit' }),
        )
        await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      }
      const quickDelete = (name: string, index = 0) =>
        userEvent.click(
          within(
            screen.getAllByRole('button', { name: new RegExp(`^${name}`) })[index].parentElement!,
          ).getByRole('button', { name: 'Quick delete' }),
        )

      it('absent: a locked chip edits and deletes as before', async () => {
        const h = renderChips()
        await quickEditSave('Charlie')
        expect(ids(h.onEventEdit)).toEqual(['c'])
        await userEvent.click(
          within(cluster('Charlie')).getByRole('button', { name: 'Quick delete' }),
        )
        expect(ids(h.onEventDelete)).toEqual(['c'])
      })

      it('true: a locked chip edit and delete ask first, then act', async () => {
        const confirm = vi.fn<Confirm>(yes)
        const h = renderChips(confirm)
        await quickEditSave('Charlie')
        expect(confirm).toHaveBeenLastCalledWith({ action: 'edit', events: [CHARLIE] })
        expect(ids(h.onEventEdit)).toEqual(['c'])
        await quickDelete('Recurring', 1)
        expect(confirm).toHaveBeenLastCalledWith({ action: 'delete', events: [LOCKED_RECUR] })
        expect(h.onEventDelete).toHaveBeenCalledExactlyOnceWith(LOCKED_RECUR)
        expect(screen.queryByRole('button', { name: /^Recurring/ })).not.toBeInTheDocument()
      })

      it('false: a locked chip edit or delete is a no-op', async () => {
        const h = renderChips(no)
        await quickEditSave('Recurring', 1)
        await quickDelete('Charlie')
        expect(h.onEventEdit).not.toHaveBeenCalled()
        expect(h.onEventDelete).not.toHaveBeenCalled()
        expect(chip('Charlie')).toBeInTheDocument()
      })

      it('async: the delete waits for the answer', async () => {
        const d = deferred()
        const h = renderChips(d.confirm)
        await quickDelete('Charlie')
        expect(chip('Charlie')).toBeInTheDocument()
        await d.answer(true)
        expect(h.onEventDelete).toHaveBeenCalledExactlyOnceWith(CHARLIE)
      })

      it('an unlocked chip never asks', async () => {
        const confirm = vi.fn<Confirm>(no)
        const h = renderChips(confirm)
        await quickDelete('Alpha')
        expect(confirm).not.toHaveBeenCalled()
        expect(ids(h.onEventDelete)).toEqual(['a'])
      })
    })
  })
})

describe('pointercancel clears every drag mode', () => {
  const TOUCH = { pointerType: 'touch', pointerId: 7 } as const
  const EVENT: CalendarEvent = {
    id: 'e1',
    title: 'Standup',
    start: '2026-05-06T09:00:00',
    end: '2026-05-06T10:00:00',
  }
  function cells(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('[data-drag-cell]')]
  }
  function ghostCount(): number {
    return document.querySelectorAll('[data-testid="ghost-event"]').length
  }

  it('a cancelled chip drag never moves the event on a later cell tap', () => {
    const onEventMove = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={onEventMove} />)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { ...TOUCH, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(chip, { ...TOUCH, clientX: 100, clientY: 124 })
    fireEvent.pointerCancel(chip, TOUCH)
    fireEvent.pointerDown(cells()[0], { clientX: 10, clientY: 10 })
    fireEvent.pointerUp(cells()[0], { clientX: 10, clientY: 10 })
    expect(onEventMove).not.toHaveBeenCalled()
  })

  it('a cancelled press on a chip does not engage a drag on the next move', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={vi.fn()} />)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { ...TOUCH, clientX: 100, clientY: 100 })
    fireEvent.pointerCancel(chip, TOUCH)
    fireEvent.pointerMove(cells()[0], { clientX: 100, clientY: 140 })
    expect(ghostCount()).toBe(0)
  })

  it('a cancelled 7-day touch press on a cell leaves no ghost', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
    fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(250))
    expect(ghostCount()).toBe(1)
    fireEvent.pointerCancel(cells()[0], TOUCH)
    expect(ghostCount()).toBe(0)
    fireEvent.pointerMove(cells()[1], { ...TOUCH, clientX: 50, clientY: 40 })
    expect(ghostCount()).toBe(0)
  })
})

describe('a confirmLockedChange that throws', () => {
  it('counts as a refusal and the drag still resets', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const locked: CalendarEvent = {
      id: 'l1',
      title: 'Locked one',
      start: '2026-05-06T09:00:00',
      end: '2026-05-06T10:00:00',
      locked: true,
    }
    const onEventMove = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[locked]}
        onEventMove={onEventMove}
        confirmLockedChange={() => {
          throw new Error('boom')
        }}
      />,
    )
    const chip = screen.getByRole('button', { name: /locked one/i })
    const cell = document.querySelectorAll<HTMLElement>('[data-drag-cell]')[0]
    fireEvent.pointerDown(chip, { clientX: 100, clientY: 100 })
    fireEvent.pointerMove(chip, { clientX: 100, clientY: 124 })
    fireEvent.pointerUp(cell, { clientX: 100, clientY: 124 })
    expect(onEventMove).not.toHaveBeenCalled()
    expect(document.querySelectorAll('[data-testid="ghost-event"]')).toHaveLength(0)
    // Reported to the window's error handling, off the call stack.
    expect(() => vi.runAllTimers()).toThrow('boom')
  })
})

describe('Escape with a prevented event', () => {
  it('keeps the selection when something else already handled Escape', () => {
    const swallow = (e: KeyboardEvent): void => e.preventDefault()
    window.addEventListener('keydown', swallow)
    const onChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[
          {
            id: 'e1',
            title: 'Standup',
            start: '2026-05-06T09:00:00',
            end: '2026-05-06T10:00:00',
          },
        ]}
        defaultSelectedEventIds={['e1']}
        onSelectedEventIdsChange={onChange}
        selectionToolbar={() => <span>tools</span>}
      />,
    )
    fireEvent.keyDown(window, { key: 'Escape', cancelable: true })
    window.removeEventListener('keydown', swallow)
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('toolbar')).toBeInTheDocument()
  })
})

describe('weekAlign', () => {
  // Saturday 2026-05-09; its week's Sunday is 2026-05-03.
  const SAT = '2026-05-09'

  function columns(): HTMLElement[] {
    return [...document.querySelectorAll('[data-drag-cell]')]
      .map((c) => c.parentElement as HTMLElement)
      .filter((c, i, all) => all.indexOf(c) === i)
  }

  it('"date" at 7 days starts the week on the anchor itself', () => {
    render(<WeekCalendarView defaultWeekStart={SAT} events={[]} weekAlign="date" />)
    expect(screen.getByRole('region', { name: 'Week calendar' })).toBeInTheDocument()
    expect(headerNames()).toEqual([
      'Sat 9',
      'Sun 10',
      'Mon 11',
      'Tue 12',
      'Wed 13',
      'Thu 14',
      'Fri 15',
    ])
  })

  it('"sunday" (the default) still snaps a Saturday anchor to its Sunday', () => {
    render(<WeekCalendarView defaultWeekStart={SAT} events={[]} weekAlign="sunday" />)
    expect(headerNames()).toEqual(['Sun 3', 'Mon 4', 'Tue 5', 'Wed 6', 'Thu 7', 'Fri 8', 'Sat 9'])
  })

  it('"date" below 7 days changes nothing (the range already starts on the anchor)', () => {
    render(<WeekCalendarView defaultWeekStart={SAT} events={[]} dayCount={3} weekAlign="date" />)
    expect(headerNames()).toEqual(['Sat 9', 'Sun 10', 'Mon 11'])
  })

  describe('across a DST transition (America/New_York)', () => {
    const ORIGINAL_TZ = process.env['TZ']

    afterEach(() => {
      if (ORIGINAL_TZ === undefined) {
        delete process.env['TZ']
      } else {
        process.env['TZ'] = ORIGINAL_TZ
      }
    })

    it('spring-forward week: seven consecutive local dates from the anchor', () => {
      process.env['TZ'] = 'America/New_York'
      // Sun 8 Mar 2026 is 23 hours long (2 AM EST springs to 3 AM EDT).
      render(<WeekCalendarView defaultWeekStart="2026-03-07" events={[]} weekAlign="date" />)
      expect(headerNames()).toEqual([
        'Sat 7',
        'Sun 8',
        'Mon 9',
        'Tue 10',
        'Wed 11',
        'Thu 12',
        'Fri 13',
      ])
    })

    it('fall-back week: seven consecutive local dates, nav steps a full 7 days', async () => {
      process.env['TZ'] = 'America/New_York'
      // Sun 1 Nov 2026 is 25 hours long (2 AM EDT falls back to 1 AM EST).
      render(<WeekCalendarView defaultWeekStart="2026-10-30" events={[]} weekAlign="date" />)
      expect(headerNames()).toEqual([
        'Fri 30',
        'Sat 31',
        'Sun 1',
        'Mon 2',
        'Tue 3',
        'Wed 4',
        'Thu 5',
      ])
      await userEvent.click(screen.getByRole('button', { name: 'Previous week' }))
      expect(headerNames()[0]).toBe('Fri 23')
      await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
      await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
      expect(headerNames()[0]).toBe('Fri 6')
    })
  })

  it('the nav bar steps 7 days from the anchor, keeping its weekday', async () => {
    render(<WeekCalendarView defaultWeekStart={SAT} events={[]} weekAlign="date" />)
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    expect(headerNames()).toEqual([
      'Sat 16',
      'Sun 17',
      'Mon 18',
      'Tue 19',
      'Wed 20',
      'Thu 21',
      'Fri 22',
    ])
    await userEvent.click(screen.getByRole('button', { name: 'Previous week' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(headerNames()[0]).toBe('Sat 2')
  })

  it('a nav select starts the week on the chosen day and expands its column', () => {
    render(<WeekCalendarView defaultWeekStart={SAT} events={[]} weekAlign="date" />)
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '13' } })
    expect(headerNames()[0]).toBe('Wed 13')
    expect(screen.getByRole('button', { name: 'Wed 13' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Thu 14' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('a controlled date anchors the week on that date', () => {
    render(<WeekCalendarView date={new Date(2026, 4, 12)} events={[]} weekAlign="date" />)
    expect(headerNames()[0]).toBe('Tue 12')
  })

  it('onWeekChange emits the Sunday of the first displayed day, only when it changes', async () => {
    const onWeekChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={SAT}
        events={[]}
        weekAlign="date"
        onWeekChange={onWeekChange}
      />,
    )
    // Sat 9 -> Sat 16: Sunday 3 -> Sunday 10.
    await userEvent.click(screen.getByRole('button', { name: 'Next week' }))
    expect(onWeekChange).toHaveBeenCalledExactlyOnceWith('2026-05-10')
    // Sat 16 -> Fri 15 (select): still Sunday 10, no fire.
    fireEvent.change(screen.getByLabelText('Day'), { target: { value: '15' } })
    expect(headerNames()[0]).toBe('Fri 15')
    expect(onWeekChange).toHaveBeenCalledOnce()
  })

  it('dayWindows follow each column real weekday, not a Sunday-first index', () => {
    const UNIFORM = Array.from({ length: 7 }, () => ({ wake: 9, sleep: 17 }))
    // Friday (Sun-first index 5) stays up until 23; Sat..Fri puts it in the LAST column.
    const NIGHT_OWL = UNIFORM.map((w, i) => (i === 5 ? { wake: 9, sleep: 23 } : w))
    render(
      <WeekCalendarView
        defaultWeekStart={SAT}
        events={[]}
        weekAlign="date"
        dayWindows={NIGHT_OWL}
      />,
    )
    const cols = columns()
    expect(cols).toHaveLength(7)
    const shaded = cols.map((c) => c.querySelectorAll('[data-testid="sleep-region"]').length)
    expect(shaded).toEqual([1, 1, 1, 1, 1, 1, 0])
  })

  it('the today header and time indicator land on the column holding today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 11, 10)) // Mon 11 May, 10:00
    render(<WeekCalendarView defaultWeekStart={SAT} events={[]} weekAlign="date" />)
    expect(screen.getByRole('button', { name: 'Mon 11' }).className).toContain('bg-item-hover')
    expect(screen.getByRole('button', { name: 'Sat 9' }).className).not.toContain('bg-item-hover')
    const indicators = columns().map(
      (c) => c.querySelectorAll('[data-testid="time-indicator"]').length,
    )
    expect(indicators).toEqual([0, 0, 1, 0, 0, 0, 0])
    expect(screen.getByTestId('time-gutter-label')).toBeInTheDocument()
  })

  it('Today stays enabled when the anchor shares today Sunday but the week excludes today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 4, 10, 10)) // Sun 10 May
    const onDateChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-11"
        events={[]}
        weekAlign="date"
        onDateChange={onDateChange}
      />,
    )
    expect(headerNames()[0]).toBe('Mon 11')
    const today = screen.getByRole('button', { name: 'Today' })
    expect(today).not.toBeDisabled()
    fireEvent.click(today)
    expect(headerNames()[0]).toBe('Sun 10')
    expect(screen.getByRole('button', { name: 'Today' })).toBeDisabled()
  })

  it('swipe stays off at 7 days: no touch-action and a touch swipe does not navigate', () => {
    render(<WeekCalendarView defaultWeekStart={SAT} events={[]} weekAlign="date" />)
    const cells = [...document.querySelectorAll<HTMLElement>('[data-drag-cell]')]
    expect(cells.every((c) => c.style.touchAction === '')).toBe(true)
    const touch = { pointerType: 'touch', pointerId: 7 } as const
    fireEvent.pointerDown(cells[0], { ...touch, clientX: 300, clientY: 100 })
    fireEvent.pointerUp(cells[0], { ...touch, clientX: 200, clientY: 100 })
    expect(headerNames()[0]).toBe('Sat 9')
  })
})

describe('touch gestures', () => {
  const TOUCH = { pointerType: 'touch', pointerId: 7 } as const
  const EVENT: CalendarEvent = {
    id: 'e1',
    title: 'Standup',
    start: '2026-05-06T09:00:00',
    end: '2026-05-06T10:00:00',
  }
  function cells(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('[data-drag-cell]')]
  }
  function ghostCount(): number {
    return document.querySelectorAll('[data-testid="ghost-event"]').length
  }
  function chip(): HTMLElement {
    return screen.getByRole('button', { name: /^standup/i })
  }
  function useFakeClock(): void {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(new Date(2026, 4, 6, 12))
  }
  function touchmovePrevented(): boolean {
    const ev = new Event('touchmove', { bubbles: true, cancelable: true })
    cells()[0].dispatchEvent(ev)
    return ev.defaultPrevented
  }
  function hold(ms = 250): void {
    act(() => vi.advanceTimersByTime(ms))
  }

  describe('chip hold-to-drag', () => {
    it('moving before the hold never moves the event', () => {
      useFakeClock()
      const onEventMove = vi.fn()
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={onEventMove} />)
      fireEvent.pointerDown(chip(), { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerMove(chip(), { ...TOUCH, clientX: 10, clientY: 60 })
      hold()
      expect(ghostCount()).toBe(0)
      fireEvent.pointerUp(chip(), { ...TOUCH, clientX: 10, clientY: 60 })
      expect(onEventMove).not.toHaveBeenCalled()
    })

    it('a held chip blocks scrolling, ignores wobble, then drags and moves', () => {
      useFakeClock()
      const onEventMove = vi.fn()
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={onEventMove} />)
      fireEvent.pointerDown(chip(), { ...TOUCH, clientX: 10, clientY: 10 })
      expect(touchmovePrevented()).toBe(false)
      hold()
      expect(touchmovePrevented()).toBe(true)
      // The ghost arrives with the hold; wobble under the move threshold commits nothing.
      expect(ghostCount()).toBe(1)
      fireEvent.pointerMove(chip(), { ...TOUCH, clientX: 10, clientY: 18 })
      fireEvent.pointerMove(chip(), { ...TOUCH, clientX: 10, clientY: 60 })
      expect(ghostCount()).toBe(1)
      fireEvent.pointerUp(chip(), { ...TOUCH, clientX: 10, clientY: 60 })
      expect(onEventMove).toHaveBeenCalledTimes(1)
      expect(touchmovePrevented()).toBe(false)
    })

    it('a release outside the grid disarms scroll blocking', () => {
      useFakeClock()
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={vi.fn()} />)
      fireEvent.pointerDown(chip(), { ...TOUCH, clientX: 10, clientY: 10 })
      hold()
      fireEvent.pointerUp(document.body, TOUCH)
      expect(touchmovePrevented()).toBe(false)
    })

    it('a release outside the grid drops a still-pending hold', () => {
      useFakeClock()
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={vi.fn()} />)
      fireEvent.pointerDown(chip(), { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerUp(document.body, TOUCH)
      hold()
      expect(touchmovePrevented()).toBe(false)
    })

    it('a mouse drag still engages at once', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={vi.fn()} />)
      fireEvent.pointerDown(chip(), { pointerType: 'mouse', pointerId: 1, clientY: 10 })
      fireEvent.pointerMove(chip(), { pointerType: 'mouse', pointerId: 1, clientY: 14 })
      expect(ghostCount()).toBe(1)
    })

    function strip(): HTMLElement {
      return document.querySelector<HTMLElement>('[data-resize="end"]')!
    }

    it('a touch resize waits out the hold and ignores wobble', () => {
      useFakeClock()
      const onEventResize = vi.fn()
      render(
        <WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventResize={onEventResize} />,
      )
      fireEvent.pointerDown(strip(), { ...TOUCH, clientX: 10, clientY: 10 })
      expect(ghostCount()).toBe(0)
      expect(touchmovePrevented()).toBe(false)
      hold()
      expect(ghostCount()).toBe(1)
      expect(touchmovePrevented()).toBe(true)
      fireEvent.pointerMove(chip(), { ...TOUCH, clientX: 10, clientY: 18 })
      fireEvent.pointerUp(chip(), { ...TOUCH, clientX: 10, clientY: 18 })
      expect(ghostCount()).toBe(0)
      expect(onEventResize).not.toHaveBeenCalled()
    })

    it('a held strip drags the edge', () => {
      useFakeClock()
      const onEventResize = vi.fn()
      render(
        <WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventResize={onEventResize} />,
      )
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect(0, 100))
      fireEvent.pointerDown(strip(), { ...TOUCH, clientX: 10, clientY: 10 })
      hold()
      fireEvent.pointerMove(chip(), { ...TOUCH, clientX: 10, clientY: 700 })
      fireEvent.pointerUp(chip(), { ...TOUCH, clientX: 10, clientY: 700 })
      expect(onEventResize).toHaveBeenCalledTimes(1)
    })

    it('a swipe from a strip never resizes', () => {
      useFakeClock()
      const onEventResize = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[EVENT]}
          dayCount={4}
          onEventResize={onEventResize}
        />,
      )
      fireEvent.pointerDown(strip(), { ...TOUCH, clientX: 300, clientY: 10 })
      fireEvent.pointerMove(chip(), { ...TOUCH, clientX: 100, clientY: 10 })
      hold()
      fireEvent.pointerUp(chip(), { ...TOUCH, clientX: 100, clientY: 10 })
      expect(onEventResize).not.toHaveBeenCalled()
      expect(headerNames()[0]).toBe('Sun 10')
    })

    it('a pen resize still starts at once and keeps the page still', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventResize={vi.fn()} />)
      fireEvent.pointerDown(strip(), { pointerType: 'pen', pointerId: 3, clientY: 10 })
      expect(ghostCount()).toBe(1)
      expect(touchmovePrevented()).toBe(true)
    })

    it('a held chip shows the drag ghost, and a release without a drag changes nothing', () => {
      useFakeClock()
      const onEventMove = vi.fn()
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={onEventMove} />)
      fireEvent.pointerDown(chip(), { ...TOUCH, clientX: 10, clientY: 10 })
      hold()
      expect(ghostCount()).toBe(1)
      fireEvent.pointerUp(chip(), { ...TOUCH, clientX: 10, clientY: 10 })
      expect(ghostCount()).toBe(0)
      expect(onEventMove).not.toHaveBeenCalled()
    })

    it('a swipe that starts on an event swipes, and chips keep vertical panning', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} dayCount={4} />)
      const layer = chip().closest<HTMLElement>('[data-chip-layer]')!
      expect(layer.style.touchAction).toBe('pan-y')
      fireEvent.pointerDown(chip(), { ...TOUCH, clientX: 300, clientY: 10 })
      fireEvent.pointerUp(chip(), { ...TOUCH, clientX: 100, clientY: 10 })
      expect(headerNames()[0]).toBe('Sun 10')
    })

    it('presses inside a chip popover never swipe', async () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} dayCount={4} />)
      fireEvent.click(chip())
      const dialog = await screen.findByRole('dialog')
      fireEvent.pointerDown(dialog, { ...TOUCH, clientX: 300, clientY: 10 })
      fireEvent.pointerUp(dialog, { ...TOUCH, clientX: 100, clientY: 10 })
      expect(headerNames()[0]).toBe('Wed 6')
    })
  })

  describe('another finger cancels the gesture', () => {
    const OTHER = { pointerType: 'touch', pointerId: 8, clientX: 90, clientY: 900 } as const
    const DOWN = { ...TOUCH, clientX: 10, clientY: 10 } as const
    const UP = { ...TOUCH, clientX: 10, clientY: 700 } as const

    function renderView() {
      const onEventMove = vi.fn()
      const onEventResize = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[EVENT]}
          onEventCreate={vi.fn()}
          onEventMove={onEventMove}
          onEventResize={onEventResize}
        />,
      )
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect(0, 100))
      return { onEventMove, onEventResize }
    }

    function tapElsewhere(): void {
      fireEvent.pointerDown(cells()[30], OTHER)
      fireEvent.pointerMove(cells()[30], OTHER)
      fireEvent.pointerUp(cells()[30], OTHER)
      fireEvent.pointerDown(chip(), OTHER)
      fireEvent.pointerUp(chip(), OTHER)
      const mouse = { ...OTHER, pointerType: 'mouse' }
      fireEvent.pointerDown(document.querySelector('[data-resize="start"]')!, mouse)
      fireEvent.pointerUp(chip(), OTHER)
    }

    it('cancels a held move until every finger is up', () => {
      useFakeClock()
      const { onEventMove } = renderView()
      const drag = (): void => {
        fireEvent.pointerDown(chip(), DOWN)
        hold()
        fireEvent.pointerMove(chip(), UP)
      }
      drag()
      expect(ghostCount()).toBe(1)
      tapElsewhere()
      expect(ghostCount()).toBe(0)
      expect(touchmovePrevented()).toBe(false)
      fireEvent.pointerUp(chip(), UP)
      expect(onEventMove).not.toHaveBeenCalled()
      expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()

      drag()
      fireEvent.pointerUp(chip(), UP)
      expect(onEventMove).toHaveBeenCalledTimes(1)
    })

    it('ignores a finger that landed on portalled content', () => {
      useFakeClock()
      const onEventMove = vi.fn()
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[EVENT]}
          onEventMove={onEventMove}
          defaultSelectedEventIds={['e1']}
          selectionToolbar={() =>
            createPortal(<button type="button">Outside</button>, document.body)
          }
        />,
      )
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect(0, 100))
      fireEvent.pointerDown(chip(), DOWN)
      hold()
      fireEvent.pointerMove(chip(), UP)
      fireEvent.pointerDown(screen.getByText('Outside'), OTHER)
      expect(ghostCount()).toBe(1)
      fireEvent.pointerUp(screen.getByText('Outside'), OTHER)
      fireEvent.pointerUp(chip(), UP)
      expect(onEventMove).toHaveBeenCalledTimes(1)
    })

    it('does not select another event by long press while a move is held', () => {
      useFakeClock()
      const other = { ...EVENT, id: 'other', title: 'Other' }
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[EVENT, other]}
          onEventMove={vi.fn()}
          selectionToolbar={() => <span>picked</span>}
        />,
      )
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect(0, 100))
      const second = screen.getByRole('button', { name: /^Other/ })
      const longPress = (): void => {
        fireEvent.pointerDown(second, OTHER)
        act(() => vi.advanceTimersByTime(600))
        fireEvent.pointerUp(second, OTHER)
      }
      fireEvent.pointerDown(chip(), DOWN)
      hold()
      fireEvent.pointerMove(chip(), UP)
      longPress()
      expect(screen.queryByText('picked')).not.toBeInTheDocument()
      expect(ghostCount()).toBe(0)

      fireEvent.pointerUp(chip(), UP)
      longPress()
      expect(screen.getByText('picked')).toBeInTheDocument()
    })

    it('cancels a pending hold', () => {
      useFakeClock()
      renderView()
      fireEvent.pointerDown(chip(), DOWN)
      tapElsewhere()
      hold()
      expect(ghostCount()).toBe(0)
      expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()
    })

    it('leaves a mouse resize running', () => {
      useFakeClock()
      const { onEventResize } = renderView()
      fireEvent.pointerDown(document.querySelector('[data-resize="end"]')!, {
        pointerType: 'mouse',
        pointerId: 1,
        clientY: 10,
      })
      tapElsewhere()
      expect(onEventResize).not.toHaveBeenCalled()
      expect(ghostCount()).toBe(1)
    })

    it('cancels a create', () => {
      useFakeClock()
      renderView()
      fireEvent.pointerDown(cells()[0], DOWN)
      hold()
      expect(ghostCount()).toBe(1)
      tapElsewhere()
      expect(ghostCount()).toBe(0)
      fireEvent.pointerUp(cells()[0], DOWN)
      expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()
    })
  })

  describe('a drag never outlives the days it started on', () => {
    const MOUSE = { pointerType: 'mouse', pointerId: 1, isPrimary: true } as const
    const TOUCHES = { ...TOUCH, isPrimary: true } as const

    function setup() {
      const handlers = { onEventMove: vi.fn(), onEventResize: vi.fn(), onEventCreate: vi.fn() }
      const view = (props: { date?: Date; dayCount?: 3 | 4 }) => (
        <WeekCalendarView
          {...(props.date ? { date: props.date } : { defaultWeekStart: WED })}
          dayCount={props.dayCount ?? 4}
          events={[EVENT]}
          {...handlers}
        />
      )
      return { handlers, view }
    }

    const STARTS = {
      move: () => chip(),
      resize: () => document.querySelector('[data-resize="end"]')!,
      create: () => cells()[0],
    } as const

    describe.each(Object.keys(STARTS) as (keyof typeof STARTS)[])('%s', (mode) => {
      describe.each([
        ['mouse', MOUSE],
        ['touch', TOUCHES],
      ] as const)('by %s', (_name, pointer) => {
        const wednesday = new Date(2026, 4, 6)
        const thursday = new Date(2026, 4, 7)

        it.each([
          [
            'the next arrow',
            {},
            () => fireEvent.click(screen.getByRole('button', { name: /^Next/ })),
          ],
          ['a new date', { date: wednesday }, 'date'],
          ['a new day count', {}, 'dayCount'],
          ['pointercancel', {}, () => fireEvent.pointerCancel(window, pointer)],
        ] as const)('is cancelled by %s', (_why, start, change) => {
          useFakeClock()
          const { handlers, view } = setup()
          const { rerender } = render(view(start))
          vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect(0, 100))
          fireEvent.pointerDown(STARTS[mode](), { ...pointer, clientX: 10, clientY: 10 })
          hold()
          fireEvent.pointerMove(cells()[0], { ...pointer, clientX: 10, clientY: 300 })
          expect(ghostCount()).toBe(1)
          if (change === 'date') rerender(view({ date: thursday }))
          else if (change === 'dayCount') rerender(view({ dayCount: 3 }))
          else change()
          expect(ghostCount()).toBe(0)
          fireEvent.pointerUp(cells()[0], { ...pointer, clientX: 10, clientY: 300 })
          expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()
          for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled()
        })
      })
    })
  })

  it('a finger starts nothing while a cancelled mouse press is still held', () => {
    useFakeClock()
    const onEventMove = vi.fn()
    const view = (date: Date) => (
      <WeekCalendarView date={date} dayCount={4} events={[EVENT]} onEventMove={onEventMove} />
    )
    const mouse = { pointerType: 'mouse', pointerId: 1, isPrimary: true, clientX: 10 } as const
    const finger = { ...TOUCH, pointerId: 5, isPrimary: true, clientX: 10, clientY: 10 } as const
    const { rerender } = render(view(new Date(2026, 4, 6)))
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect(0, 100))
    fireEvent.pointerDown(chip(), { ...mouse, clientY: 10 })
    fireEvent.pointerMove(cells()[0], { ...mouse, clientY: 300 })
    rerender(view(new Date(2026, 4, 5)))
    fireEvent.pointerDown(chip(), finger)
    hold()
    expect(ghostCount()).toBe(0)
    fireEvent.pointerUp(chip(), finger)
    fireEvent.pointerUp(cells()[0], { ...mouse, clientY: 300 })
    fireEvent.pointerDown(chip(), finger)
    hold()
    expect(ghostCount()).toBe(1)
    expect(onEventMove).not.toHaveBeenCalled()
  })

  describe('7-day hold-to-create', () => {
    it('a drag only starts creating after the hold', () => {
      useFakeClock()
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(ghostCount()).toBe(0)
      hold()
      expect(ghostCount()).toBe(1)
      expect(touchmovePrevented()).toBe(true)
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(screen.getByLabelText('Event title')).toBeInTheDocument()
    })

    it('a quick tap still opens the create form', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(screen.getByLabelText('Event title')).toBeInTheDocument()
    })

    it('a press that moves away before the hold creates nothing', () => {
      render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerMove(cells()[0], { ...TOUCH, clientX: 10, clientY: 40 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 40 })
      expect(screen.queryByLabelText('Event title')).not.toBeInTheDocument()
    })
  })

  describe('selection is cleared when the gesture ends', () => {
    function renderSelected(dayCount: WeekCalendarDayCount = 7): void {
      render(
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[EVENT]}
          dayCount={dayCount}
          defaultSelectedEventIds={['e1']}
          selectionToolbar={() => <span>picked</span>}
          onEventCreate={vi.fn()}
        />,
      )
    }
    const toolbar = (): HTMLElement | null => screen.queryByRole('toolbar')

    it('a mouse create keeps the toolbar until release', () => {
      renderSelected()
      const at = { pointerType: 'mouse', pointerId: 1, clientY: 0 }
      fireEvent.pointerDown(cells()[0], at)
      expect(toolbar()).toBeInTheDocument()
      fireEvent.pointerUp(cells()[0], at)
      expect(toolbar()).not.toBeInTheDocument()
    })

    it.each([4, 7] as const)('a cancelled touch keeps it (%i days)', (dayCount) => {
      renderSelected(dayCount)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerCancel(cells()[0], TOUCH)
      expect(toolbar()).toBeInTheDocument()
    })

    it('a swipe keeps it', () => {
      renderSelected(4)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 300, clientY: 10 })
      fireEvent.pointerMove(cells()[0], { ...TOUCH, clientX: 100, clientY: 10 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 100, clientY: 10 })
      expect(toolbar()).toBeInTheDocument()
    })

    it('an unmoved tap clears it and swallows the click that follows', () => {
      renderSelected(4)
      fireEvent.pointerDown(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      fireEvent.pointerUp(cells()[0], { ...TOUCH, clientX: 10, clientY: 10 })
      expect(toolbar()).not.toBeInTheDocument()
      // The grid moved up under the finger: the tap's click must not open the chip now there.
      fireEvent.click(chip())
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('a release outside the grid does not clear on a later chip press', () => {
      renderSelected()
      const at = { pointerType: 'mouse', pointerId: 1, clientY: 0 }
      fireEvent.pointerDown(cells()[0], at)
      fireEvent.pointerUp(document.body, at)
      fireEvent.pointerUp(chip(), at)
      expect(toolbar()).toBeInTheDocument()
    })
  })

  describe('create across the spring-forward gap', () => {
    it('keeps the dragged duration when both times land on one instant', async () => {
      const onEventCreate = vi.fn()
      // America/New_York: 2026-03-08 skips 2:00 to 3:00.
      render(
        <WeekCalendarView
          defaultWeekStart="2026-03-08"
          dayCount={1}
          events={[]}
          hourStart={0}
          hourCount={6}
          hourHeight={48}
          onEventCreate={onEventCreate}
        />,
      )
      const at = { pointerType: 'mouse', pointerId: 1 }
      fireEvent.pointerDown(cells()[2], at)
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect(0, 100))
      fireEvent.pointerMove(cells()[2], { ...at, clientX: 10, clientY: 48 * 2 + 40 })
      fireEvent.pointerUp(cells()[2], at)
      await userEvent.type(screen.getByLabelText('Event title'), 'Gap')
      await userEvent.click(screen.getByRole('button', { name: 'Create' }))
      const { start, end } = onEventCreate.mock.calls[0][0] as CalendarEvent
      expect(Date.parse(end) - Date.parse(start)).toBe(60 * 60 * 1000)
    })
  })
})
