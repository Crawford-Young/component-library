import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from './week-calendar-view'

// #338: `fixedWindow` holds the grid to exactly hourStart..hourStart + hourCount. The week of
// Sun 3 May 2026; Monday 4 May is column 1. A 9am-5pm window: 8 hours.
const WINDOW = { hourStart: 9, hourCount: 8 } as const
const HOURS = WINDOW.hourCount
const NINE_TO_FIVE = ['9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm']

function renderFixed(
  evts: CalendarEvent[],
  extra: Partial<WeekCalendarViewProps> = {},
): ReturnType<typeof render> {
  return render(
    <WeekCalendarView
      defaultWeekStart="2026-05-04"
      events={evts}
      {...WINDOW}
      fixedWindow
      {...extra}
    />,
  )
}

/** The chip's positioned root: the trigger button's parent. */
function chipRoot(name: RegExp, index = 0): HTMLElement {
  return screen.getAllByRole('button', { name })[index]!.parentElement!
}

function chipBox(name: RegExp, index = 0): { top: number; height: number } {
  const box = chipRoot(name, index)
  return { top: parseFloat(box.style.top), height: parseFloat(box.style.height) }
}

function gutterLabels(): string[] {
  const grid = document.querySelector('[data-drag-cell]')!.parentElement!.parentElement!
  return Array.from(grid.firstElementChild!.querySelectorAll('[aria-hidden]')).map(
    (el) => el.textContent ?? '',
  )
}

const CUT_TOP = ['rounded-t-none', '[&_[data-resize=start]]:hidden']
const CUT_BOTTOM = ['rounded-b-none', '[&_[data-resize=end]]:hidden']

describe('WeekCalendarView fixedWindow (#338)', () => {
  it('draws an event inside the window at its time, uncut, in an unchanged window', () => {
    renderFixed([
      { id: 'in', title: 'Inside', start: '2026-05-04T10:00:00', end: '2026-05-04T11:00:00' },
    ])
    expect(gutterLabels()).toEqual(NINE_TO_FIVE)
    expect(chipBox(/inside/i).top).toBeCloseTo((1 / HOURS) * 100, 5)
    expect(chipBox(/inside/i).height).toBeCloseTo((1 / HOURS) * 100, 5)
    for (const cls of [...CUT_TOP, ...CUT_BOTTOM]) expect(chipRoot(/inside/i)).not.toHaveClass(cls)
  })

  it('clips an event crossing the top edge to the window, its top cut, without growing it', () => {
    renderFixed([
      { id: 'top', title: 'Early shift', start: '2026-05-04T07:30:00', end: '2026-05-04T10:00:00' },
    ])
    expect(gutterLabels()).toEqual(NINE_TO_FIVE)
    const { top, height } = chipBox(/early shift/i)
    expect(top).toBe(0)
    expect(height).toBeCloseTo((1 / HOURS) * 100, 5)
    const root = chipRoot(/early shift/i)
    for (const cls of CUT_TOP) expect(root).toHaveClass(cls)
    for (const cls of CUT_BOTTOM) expect(root).not.toHaveClass(cls)
  })

  it('clips an event crossing the bottom edge to the window, its bottom cut', () => {
    renderFixed([
      { id: 'bot', title: 'Late shift', start: '2026-05-04T16:00:00', end: '2026-05-04T18:30:00' },
    ])
    expect(gutterLabels()).toEqual(NINE_TO_FIVE)
    const { top, height } = chipBox(/late shift/i)
    expect(top).toBeCloseTo((7 / HOURS) * 100, 5)
    expect(top + height).toBeCloseTo(100, 5)
    const root = chipRoot(/late shift/i)
    for (const cls of CUT_BOTTOM) expect(root).toHaveClass(cls)
    for (const cls of CUT_TOP) expect(root).not.toHaveClass(cls)
  })

  it('cuts both edges of an event running through the whole window', () => {
    renderFixed([
      { id: 'all', title: 'Long haul', start: '2026-05-04T06:00:00', end: '2026-05-04T20:00:00' },
    ])
    expect(chipBox(/long haul/i)).toEqual({ top: 0, height: 100 })
    for (const cls of [...CUT_TOP, ...CUT_BOTTOM]) expect(chipRoot(/long haul/i)).toHaveClass(cls)
  })

  it('does not draw events wholly outside the window, edges included, nor grow it', () => {
    renderFixed([
      { id: 'a', title: 'Dawn swim', start: '2026-05-04T06:00:00', end: '2026-05-04T07:00:00' },
      { id: 'b', title: 'Pre-read', start: '2026-05-04T08:00:00', end: '2026-05-04T09:00:00' },
      { id: 'c', title: 'Commute', start: '2026-05-05T17:00:00', end: '2026-05-05T18:00:00' },
      { id: 'd', title: 'Supper', start: '2026-05-06T19:00:00', end: '2026-05-06T20:00:00' },
    ])
    expect(gutterLabels()).toEqual(NINE_TO_FIVE)
    expect(document.querySelectorAll('[data-drag-cell]')).toHaveLength(HOURS * 7)
    expect(screen.queryByRole('button', { name: /dawn swim|pre-read|commute|supper/i })).toBeNull()
  })

  it('keeps a short clip at the bottom edge at its 15-minute minimum inside the grid', () => {
    renderFixed([
      { id: 'q', title: 'Wrap up', start: '2026-05-04T16:55:00', end: '2026-05-04T18:00:00' },
    ])
    const { top, height } = chipBox(/wrap up/i)
    expect(top + height).toBeCloseTo(100, 5)
    expect(height).toBeCloseTo((0.25 / HOURS) * 100, 5)
  })

  it('clips the overnight continuation chip and drops the segment outside the window', () => {
    renderFixed([
      { id: 'o', title: 'Red-eye', start: '2026-05-04T21:00:00', end: '2026-05-05T10:00:00' },
    ])
    // Monday's 9pm-midnight segment is after the window; Tuesday's 0:00-10:00 crosses its top.
    const chips = screen.getAllByRole('button', { name: /red-eye/i })
    expect(chips).toHaveLength(1)
    const { top, height } = chipBox(/red-eye/i)
    expect(top).toBe(0)
    expect(height).toBeCloseTo((1 / HOURS) * 100, 5)
    for (const cls of CUT_TOP) expect(chipRoot(/red-eye/i)).toHaveClass(cls)
  })

  it('lays overlaps out on the clipped spans', () => {
    // Clipped, both start within 30 minutes of 9am, so they share the column side by side.
    renderFixed([
      { id: 'l', title: 'Night watch', start: '2026-05-04T06:00:00', end: '2026-05-04T10:00:00' },
      { id: 's', title: 'Handover', start: '2026-05-04T09:10:00', end: '2026-05-04T09:40:00' },
    ])
    expect(chipRoot(/night watch/i).style.width).toBe('calc(50% - 2px)')
    expect(chipRoot(/handover/i).style.left).toBe('calc(50% + 1px)')
  })

  it('holds the dayWindows union fixed too, shading inside it as before', () => {
    const win = { wake: 7, sleep: 22 }
    renderFixed(
      [
        { id: 'e', title: 'Early run', start: '2026-05-04T05:00:00', end: '2026-05-04T06:00:00' },
        { id: 'x', title: 'Night cap', start: '2026-05-04T21:30:00', end: '2026-05-04T23:00:00' },
      ],
      { dayWindows: Array.from({ length: 7 }, () => win) },
    )
    expect(gutterLabels()[0]).toBe('7am')
    expect(gutterLabels()).toHaveLength(15)
    expect(screen.queryByRole('button', { name: /early run/i })).toBeNull()
    const { top, height } = chipBox(/night cap/i)
    expect(top + height).toBeCloseTo(100, 5)
    for (const cls of CUT_BOTTOM) expect(chipRoot(/night cap/i)).toHaveClass(cls)
  })

  it('keeps a cut chip clickable with its whole event', () => {
    const onEventClick = vi.fn()
    renderFixed(
      [
        {
          id: 'top',
          title: 'Early shift',
          start: '2026-05-04T07:30:00',
          end: '2026-05-04T10:00:00',
        },
      ],
      { onEventClick },
    )
    fireEvent.click(screen.getByRole('button', { name: /early shift/i }))
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'top', start: '2026-05-04T07:30:00' }),
      expect.objectContaining({ isOverflow: false }),
    )
  })

  it('keeps a cut chip draggable, its ghost held on the grid', () => {
    const onEventMove = vi.fn()
    renderFixed(
      [
        {
          id: 'top',
          title: 'Early shift',
          start: '2026-05-04T07:30:00',
          end: '2026-05-04T10:00:00',
        },
      ],
      { onEventMove },
    )
    const chip = screen.getByRole('button', { name: /early shift/i })
    fireEvent.pointerDown(chip, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(chip, { clientY: 120, clientX: 100 })
    const ghost = screen.getByTestId('ghost-event')
    // Pressed 3h15m into the event, moved down a slot: the ghost starts 7:45, above the window.
    expect(ghost.style.top).toBe('0%')
    expect(ghost.textContent).toContain('7:45')
    fireEvent.pointerUp(chip)
    expect(onEventMove).toHaveBeenCalledOnce()
  })
})

describe('WeekCalendarView fixedWindow chip layout (#350)', () => {
  it('a long event clipped to a sliver is drawn one line, its start time beside the title', () => {
    renderFixed([
      { id: 'c', title: 'Closing shift', start: '2026-05-04T16:45:00', end: '2026-05-04T19:00:00' },
      { id: 'u', title: 'Stand-up', start: '2026-05-04T10:00:00', end: '2026-05-04T11:00:00' },
    ])
    const title = screen.getByText('Closing shift')
    expect(title.parentElement).toBe(screen.getByText('4:45').parentElement!.parentElement)
    expect(title.parentElement).not.toBe(screen.getByRole('button', { name: /closing shift/i }))
    // The drawn span never reaches the DOM.
    expect(chipRoot(/closing shift/i).getAttribute('style')).not.toMatch(/drawn/)
  })
})

describe('WeekCalendarView fixedWindow default (#338)', () => {
  const OUTSIDE: CalendarEvent[] = [
    { id: 'e', title: 'Early run', start: '2026-05-04T06:30:00', end: '2026-05-04T07:30:00' },
    { id: 's', title: 'Straddle', start: '2026-05-05T16:30:00', end: '2026-05-05T18:20:00' },
    { id: 'o', title: 'Overnight', start: '2026-05-06T21:00:00', end: '2026-05-07T02:00:00' },
  ]

  it('false grows the window to every timed event, the same output as leaving it out', () => {
    const absent = render(
      <WeekCalendarView defaultWeekStart="2026-05-04" events={OUTSIDE} {...WINDOW} />,
    )
    const html = absent.container.innerHTML
    absent.unmount()
    const off = renderFixed(OUTSIDE, { fixedWindow: false })
    expect(gutterLabels()).toHaveLength(24)
    expect(screen.getAllByRole('button', { name: /overnight/i })).toHaveLength(2)
    expect(off.container.innerHTML).toBe(html)
  })
})
