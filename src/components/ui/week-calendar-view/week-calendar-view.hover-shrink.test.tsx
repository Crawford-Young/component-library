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
  { id: 'b', title: 'Review', start: '2026-05-06T09:15:00', end: '2026-05-06T10:15:00' },
]

// The day column the chip sits in: with one full-width chip, its layout box is the column
// inset by the 1px left / 2px width margins getEventStyle applies, i.e. CHIP_RECT.
const COLUMN_RECT: DOMRect = {
  ...zeroRect,
  left: CHIP_RECT.left - 1,
  right: CHIP_RECT.right + 1,
  top: 0,
  bottom: 1000,
  x: CHIP_RECT.left - 1,
  width: CHIP_RECT.width + 2,
  height: 1000,
}

function mockRects(live: () => DOMRect = () => CHIP_RECT): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.classList.contains('group')) return live()
    return this.querySelector(':scope > [data-drag-cell]') !== null ? COLUMN_RECT : zeroRect
  })
}

function mockChipRect(): void {
  mockRects()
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

  it("a middle-day continuation strip (#381) gets no hover edge; the day's own chip does", () => {
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        dayCount={1}
        events={[
          solo,
          { id: 'm', title: 'Trip', start: '2026-05-05T20:00:00', end: '2026-05-07T08:00:00' },
        ]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    expect(
      screen.getByRole('button', { name: /^Trip.*, continues all day ?, \w+day, \w+ \d+$/ }),
    ).toBeInTheDocument()
    expect(strips()).toHaveLength(1)
  })

  it('renders no strip without onEventCreate', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[solo]} hoverShrinkCreate />)
    expect(strips()).toHaveLength(0)
  })

  it('gates the width transition on motion-safe, on the hovered chip only (#263)', () => {
    mockChipRect()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={overlapping}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    // Nothing hovered yet: no chip animates a layout change.
    expect(chipRoot(/standup/i).className).not.toContain('transition-[width]')
    expect(chipRoot(/review/i).className).not.toContain('transition-[width]')
    enter(strips()[0])
    const cls = chipRoot(/standup/i).className
    expect(cls).toContain('motion-safe:transition-[width]')
    expect(cls).toContain('motion-safe:duration-150')
    expect(chipRoot(/review/i).className).not.toContain('transition-[width]')
    // It keeps the transition through the restore.
    fireEvent.pointerMove(grid(), { clientX: 300, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(50% - 2px)')
    expect(chipRoot(/standup/i).className).toContain('motion-safe:transition-[width]')
  })

  it('drops the transition when the layout changes, so a re-layout snaps (#263)', () => {
    mockChipRect()
    const props = { defaultWeekStart: WED, onEventCreate: vi.fn(), hoverShrinkCreate: true }
    const { rerender } = render(<WeekCalendarView {...props} events={[solo]} resyncToken={1} />)
    enter(strips()[0])
    fireEvent.pointerMove(grid(), { clientX: 300, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).className).toContain('transition-[width]')
    rerender(<WeekCalendarView {...props} events={overlapping} resyncToken={2} />)
    expect(chipRoot(/standup/i).className).not.toContain('transition-[width]')
  })

  it('keeps the stored box with the grid when it scrolls while shrunk (#263)', () => {
    let scrolled = 0
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this.classList.contains('group')) {
        return { ...CHIP_RECT, top: CHIP_RECT.top - scrolled, bottom: CHIP_RECT.bottom - scrolled }
      }
      return this.querySelector(':scope > [data-drag-cell]') !== null
        ? { ...COLUMN_RECT, top: -scrolled, bottom: 1000 - scrolled }
        : zeroRect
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
    // The grid scrolls 30px up: the chip is now at y 20..70 on screen.
    scrolled = 30
    fireEvent.pointerMove(grid(), { clientX: 190, clientY: 40, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
    // 90 was inside the chip before the scroll; now it is below it.
    fireEvent.pointerMove(grid(), { clientX: 190, clientY: 90, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('restores instead of throwing when the shrunk chip’s day column unmounts (#263)', () => {
    mockChipRect()
    const friday: CalendarEvent = {
      id: 'f',
      title: 'Friday sync',
      start: '2026-05-08T09:00:00',
      end: '2026-05-08T10:00:00',
    }
    const props = { defaultWeekStart: WED, onEventCreate: vi.fn(), hoverShrinkCreate: true }
    const { rerender } = render(<WeekCalendarView {...props} dayCount={4} events={[friday]} />)
    enter(strips()[0])
    expect(chipRoot(/friday sync/i).style.width).toBe('calc(70% - 2px)')
    // Only the first day remains: the shrunk chip's column (index 2) is gone.
    rerender(<WeekCalendarView {...props} dayCount={1} events={[friday]} />)
    const onError = vi.fn((e: ErrorEvent) => e.preventDefault())
    window.addEventListener('error', onError)
    fireEvent.pointerMove(grid(), { clientX: 150, clientY: 70, pointerId: 1 })
    window.removeEventListener('error', onError)
    expect(onError).not.toHaveBeenCalled()
    // Bringing the day back must not resurrect a stale shrink.
    rerender(<WeekCalendarView {...props} dayCount={4} events={[friday]} />)
    expect(chipRoot(/friday sync/i).style.width).toBe('calc(100% - 2px)')
  })

  it('measures the slot against the column without its border (#263)', () => {
    mockRects()
    // The day column's 1px right border: percentage widths resolve against 101px of its 102px.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.querySelector(':scope > [data-drag-cell]') !== null ? 102 : 0
    })
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.querySelector(':scope > [data-drag-cell]') !== null ? 101 : 0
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
    // The chip ends at 99 + 1 + 101 - 2 = 199, not 200.
    fireEvent.pointerMove(grid(), { clientX: 198, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
    fireEvent.pointerMove(grid(), { clientX: 199.5, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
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

  it('a repeat strip-enter while shrunk keeps the first rect', () => {
    let current = CHIP_RECT
    mockRects(() => current)
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    current = { ...CHIP_RECT, right: 150, width: 50 } as DOMRect
    enter(strips()[0])
    // Inside the ORIGINAL rect (freed area), outside the smaller one.
    fireEvent.pointerMove(grid(), { clientX: 190, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
  })

  it('stores the layout box, not a part-grown live box, when re-entering mid-restore', () => {
    // Mid-transition the live chip is only 50px wide, though its slot is 100px.
    mockRects(() => ({ ...CHIP_RECT, right: 150, width: 50 }) as DOMRect)
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[solo]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[0])
    // 190 is inside the slot's layout box (100..200) but outside the live one (100..150).
    fireEvent.pointerMove(grid(), { clientX: 190, clientY: 70, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(70% - 2px)')
    // Top and bottom still come from the live box; past them it restores.
    fireEvent.pointerMove(grid(), { clientX: 190, clientY: 500, pointerId: 1 })
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
  })

  it('derives the layout box from the overlap column', () => {
    // Two overlapping chips: the second sits in the right half of the day column.
    mockRects()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={overlapping}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    enter(strips()[1])
    // Review's layout box: column 99..201 split in two, then inset 1px left / 2px wide = 151..200.
    fireEvent.pointerMove(grid(), { clientX: 160, clientY: 70, pointerId: 1 })
    expect(chipRoot(/review/i).style.width).toBe('calc(35% - 2px)')
    fireEvent.pointerMove(grid(), { clientX: 120, clientY: 70, pointerId: 1 })
    expect(chipRoot(/review/i).style.width).toBe('calc(50% - 2px)')
  })

  it('derives the layout box of an indented chip from its left and width fractions', () => {
    // Review starts 30 min into Standup, so it is overlaid: indented by a third, two thirds wide.
    mockRects()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[
          solo,
          { id: 'b', title: 'Review', start: '2026-05-06T09:30:00', end: '2026-05-06T10:30:00' },
        ]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
      />,
    )
    const width = (): number =>
      parseFloat(/calc\(([\d.]+)%/.exec(chipRoot(/review/i).style.width)![1])
    enter(strips()[1])
    expect(width()).toBeCloseTo((200 / 3) * 0.7)
    // Layout box: column 99..201, left a third in (133), inset 1px / 2px wide = 134..200.
    fireEvent.pointerMove(grid(), { clientX: 140, clientY: 70, pointerId: 1 })
    expect(width()).toBeCloseTo((200 / 3) * 0.7)
    fireEvent.pointerMove(grid(), { clientX: 130, clientY: 70, pointerId: 1 })
    expect(width()).toBeCloseTo(200 / 3)
  })

  it('does not bring back a shrink from before the prop was turned off', () => {
    mockChipRect()
    const props = { defaultWeekStart: WED, events: [solo], onEventCreate: vi.fn() }
    const { rerender } = render(<WeekCalendarView {...props} hoverShrinkCreate />)
    enter(strips()[0])
    rerender(<WeekCalendarView {...props} hoverShrinkCreate={false} />)
    rerender(<WeekCalendarView {...props} hoverShrinkCreate />)
    expect(chipRoot(/standup/i).style.width).toBe('calc(100% - 2px)')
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
    fireEvent.pointerDown(strips()[0], { pointerId: 1, clientX: 150, clientY: 60, shiftKey: true })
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
