import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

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

const CHIP_RECT: DOMRect = {
  ...zeroRect,
  left: 100,
  right: 200,
  top: 50,
  bottom: 100,
  x: 100,
  width: 100,
  height: 50,
}

const solo: CalendarEvent = {
  id: 'a',
  title: 'Standup',
  start: '2026-05-06T09:00:00',
  end: '2026-05-06T10:00:00',
}

const overlapping: CalendarEvent[] = [
  solo,
  { id: 'b', title: 'Review', start: '2026-05-06T09:30:00', end: '2026-05-06T10:30:00' },
]

function mockChipRect(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.classList.contains('group') ? CHIP_RECT : zeroRect
  })
}

const chipRoot = (name: RegExp): HTMLElement =>
  screen.getByRole('button', { name }).parentElement as HTMLElement
const strips = (): NodeListOf<Element> => document.querySelectorAll('[data-hover-edge]')
const grid = (): HTMLElement =>
  document.querySelector('[data-drag-cell]')!.parentElement!.parentElement!
const enter = (strip: Element, pointerType = 'mouse'): void => {
  fireEvent.pointerEnter(strip, { pointerType, pointerId: 1 })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('WeekCalendarView hoverShrinkCreate', () => {
  it('is off by default: no strip, no transition class, width untouched', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[solo]} onEventCreate={vi.fn()} />)
    expect(strips()).toHaveLength(0)
    const root = chipRoot(/standup/i)
    expect(root.className).not.toContain('transition-[width]')
    expect(root.style.width).toBe('calc(100% - 2px)')
  })

  it('renders one strip per chip when on', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={overlapping}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    expect(strips()).toHaveLength(2)
  })

  it('renders no strip without onEventCreate', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[solo]} hoverShrinkCreate />)
    expect(strips()).toHaveLength(0)
  })

  it('gates the width transition on motion-safe', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    const cls = chipRoot(/standup/i).className
    expect(cls).toContain('motion-safe:transition-[width]')
    expect(cls).toContain('motion-safe:duration-150')
  })

  it('a mouse entering the strip shrinks the chip to 70% of its slot', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
  })

  it('shrinks to 70% of the overlap slot, not of the column', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={overlapping}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    expect(chipRoot(/standup/i).style.width).toBe('calc(50% - 2px)')
    enter(strips()[0])
    expect(chipRoot(/standup/i).style.width).toBe('calc(35% - 2px)')
    expect(chipRoot(/review/i).style.width).toBe('calc(50% - 2px)')
  })

  it('a pen shrinks too; a touch pointer does not', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0], 'touch')
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
    enter(strips()[0], 'pen')
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
  })

  it('stays shrunk while the pointer moves inside the stored rect, restores outside it', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    fireEvent.pointerMove(grid(), { clientX: 190, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
    fireEvent.pointerMove(grid(), { clientX: 300, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it.each([
    ['above', 150, 10],
    ['below', 150, 500],
    ['left', 10, 70],
  ])('restores when the pointer leaves %s the rect', (_n, x, y) => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    fireEvent.pointerMove(grid(), { clientX: x, clientY: y, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('restores when the pointer leaves the grid', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    fireEvent.pointerLeave(grid(), { pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('a grid pointermove with nothing shrunk changes nothing', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    fireEvent.pointerMove(grid(), { clientX: 300, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('a drag-create in the freed area calls onEventCreate, and the chip stays shrunk until release', async () => {
    mockChipRect()
    const onCreate = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={onCreate}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    // The cell beside the chip: Wednesday's 9:00 row (day 3 of 7, row 1 of 14 from 8am).
    const cell = document.querySelectorAll('[data-drag-cell]')[3 * 14 + 1]
    fireEvent.pointerDown(cell, { pointerId: 1, pointerType: 'mouse', clientX: 190, clientY: 70 })
    // Pointer leaves the stored rect mid create-drag: the chip must not jump back.
    fireEvent.pointerMove(grid(), { clientX: 400, clientY: 300, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
    fireEvent.pointerUp(cell, { pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
    await userEvent.type(screen.getByLabelText('Event title'), 'New')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onCreate).toHaveBeenCalledTimes(1)
    const draft = onCreate.mock.calls[0][0] as { start: string; end: string }
    const start = new Date(draft.start)
    expect([start.getFullYear(), start.getMonth(), start.getDate()]).toEqual([2026, 4, 6])
    expect([start.getHours(), start.getMinutes()]).toEqual([9, 0])
    expect(new Date(draft.end).getTime()).toBeGreaterThan(start.getTime())
  })

  it('a repeat strip-enter while shrunk keeps the first, unshrunk rect', () => {
    const smaller = { ...CHIP_RECT, right: 150, width: 50 } as DOMRect
    let current = CHIP_RECT
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this.classList.contains('group') ? current : zeroRect
    })
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    current = smaller
    enter(strips()[0])
    // Inside the ORIGINAL rect (freed area), outside the smaller one.
    fireEvent.pointerMove(grid(), { clientX: 190, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
  })

  it('turning the prop off un-shrinks a shrunk chip', () => {
    mockChipRect()
    const props = { defaultWeekStart: WED, events: [solo], onEventCreate: vi.fn() }
    const { rerender } = render(<WeekCalendarView {...props} hoverShrinkCreate />)
    enter(strips()[0])
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
    rerender(<WeekCalendarView {...props} hoverShrinkCreate={false} />)
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('does not shrink while a create drag is active', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    fireEvent.pointerDown(document.querySelector('[data-drag-cell]')!, {
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 5,
      clientY: 5,
    })
    enter(strips()[0])
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('does not shrink while a move press is pending', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        onEventMove={vi.fn()}
        hoverShrinkCreate
      />,
    )
    fireEvent.pointerDown(screen.getByRole('button', { name: /standup/i }), {
      clientX: 150,
      clientY: 60,
    })
    enter(strips()[0])
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('pressing the shrunk chip to move it restores the width and the move still happens', () => {
    mockChipRect()
    const onMove = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        onEventMove={onMove}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { clientX: 150, clientY: 60, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
    fireEvent.pointerMove(grid(), { clientX: 150, clientY: 200, pointerId: 1 })
    fireEvent.pointerUp(grid(), { pointerId: 1 })
    expect(onMove).toHaveBeenCalledTimes(1)
  })

  it('pressing a resize strip on the shrunk chip restores the width and resizes', () => {
    mockChipRect()
    const onResize = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        onEventResize={onResize}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    fireEvent.pointerDown(document.querySelector('[data-resize="end"]')!, {
      clientX: 150,
      clientY: 99,
      pointerId: 1,
    })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
    fireEvent.pointerMove(grid(), { clientX: 150, clientY: 300, pointerId: 1 })
    fireEvent.pointerUp(grid(), { pointerId: 1 })
    expect(onResize).toHaveBeenCalledTimes(1)
  })

  it('Shift+press on the strip still starts a recurrence select', () => {
    mockChipRect()
    const onEdit = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        onEventEdit={onEdit}
        hoverShrinkCreate
      />,
    )
    fireEvent.pointerDown(strips()[0], { clientX: 150, clientY: 60, shiftKey: true })
    fireEvent.pointerUp(grid(), { pointerId: 1 })
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a', recurrenceDays: ['Wed'] }),
    )
  })

  it('Ctrl+click multi-selects with the prop on', () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={overlapping}
        onEventCreate={vi.fn()}
        selectionToolbar={(ctx) => <span>{ctx.selectedEvents.length} selected</span>}
        hoverShrinkCreate
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /standup/i }), { ctrlKey: true })
    fireEvent.click(screen.getByRole('button', { name: /review/i }), { ctrlKey: true })
    expect(screen.getByText('2 selected')).toBeInTheDocument()
  })

  it('keyboard Enter on the chip opens its popover; strips are not tab stops', async () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    const chip = screen.getByRole('button', { name: /standup/i })
    chip.focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(strips()[0]).not.toHaveAttribute('tabindex')
  })
})
