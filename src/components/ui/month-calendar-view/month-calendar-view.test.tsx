import * as React from 'react'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import {
  MonthCalendarView,
  type LockedChangeContext,
  type MonthCalendarViewProps,
} from './month-calendar-view'

// December 2026: the 1st is a Tuesday, the 6th a Sunday.
const DATE = new Date(2026, 11, 15)

function ev(id: string, title: string, start: Date, end: Date, extra?: Partial<CalendarEvent>) {
  return { id, title, start: start.toISOString(), end: end.toISOString(), ...extra }
}

const EVENTS: readonly CalendarEvent[] = [
  ev('a', 'Standup', new Date(2026, 11, 8, 9, 0), new Date(2026, 11, 8, 9, 30)),
  ev('b', 'Planning', new Date(2026, 11, 8, 14, 15), new Date(2026, 11, 8, 15, 0), {
    color: 'blue',
  }),
]

function setup(props: Partial<MonthCalendarViewProps> = {}) {
  return render(<MonthCalendarView date={DATE} events={EVENTS} {...props} />)
}

/** Accessible-name matcher for a selected pill (the sr-only suffix may or may not get a space). */
function sel(name: string): RegExp {
  return new RegExp(`^${name} ?, selected$`)
}

function cells(): HTMLElement[] {
  return screen.getAllByRole('gridcell')
}

afterEach(() => {
  vi.useRealTimers()
})

describe('MonthCalendarView layout', () => {
  it('renders a labelled region with weekday headers starting Sunday', () => {
    setup()
    expect(screen.getByRole('region', { name: 'Month calendar' })).toBeInTheDocument()
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent)
    expect(heads).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
  })

  it('renders 5 week rows for December 2026 (Sunday start) and 6 for Monday start', () => {
    const { unmount } = setup()
    expect(cells()).toHaveLength(35)
    unmount()
    setup({ weekStartsOn: 1 })
    expect(cells()).toHaveLength(35)
    expect(screen.getAllByRole('columnheader')[0]).toHaveTextContent('Mon')
  })

  it('renders 6 rows when the month spills over (Aug 2026, Sunday start)', () => {
    setup({ date: new Date(2026, 7, 10), events: [] })
    expect(cells()).toHaveLength(42)
  })

  it('never renders fewer than 5 rows (Feb 2026 starts on a Sunday)', () => {
    setup({ date: new Date(2026, 1, 10), events: [] })
    expect(cells()).toHaveLength(35)
  })

  it('mutes days outside the displayed month', () => {
    setup()
    const nov29 = screen.getByRole('button', { name: 'Sunday, November 29' })
    const dec8 = screen.getByRole('button', { name: 'Tuesday, December 8' })
    expect(nov29.closest('[role="gridcell"]')).toHaveAttribute('data-outside-month', 'true')
    expect(dec8.closest('[role="gridcell"]')).not.toHaveAttribute('data-outside-month')
  })

  it('marks today with aria-current="date" on its day-number button only', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 6, 12, 0))
    setup()
    const today = screen.getByRole('button', { name: 'Sunday, December 6' })
    expect(today).toHaveAttribute('aria-current', 'date')
    expect(document.querySelectorAll('[aria-current="date"]')).toHaveLength(1)
    // Without its own colour the forced-colours focus outline is CanvasText in Firefox, the same as
    // the today marker it touches.
    expect(today).toHaveClass('forced-colors:focus-visible:outline-[color:Highlight]')
  })

  it('merges className, forwards ref and overrides the aria-label', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <MonthCalendarView
        date={DATE}
        events={EVENTS}
        className="extra"
        ref={ref}
        aria-label="Team month"
      />,
    )
    const region = screen.getByRole('region', { name: 'Team month' })
    expect(region).toHaveClass('extra')
    expect(ref.current).toBe(region)
  })

  it('fires onDayClick with the day from the number button', async () => {
    const onDayClick = vi.fn()
    setup({ onDayClick })
    await userEvent.click(screen.getByRole('button', { name: 'Saturday, December 12' }))
    expect(onDayClick).toHaveBeenCalledTimes(1)
    const d = onDayClick.mock.calls[0][0] as Date
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 12])
  })

  it('fires onDayClick when empty cell space is clicked', async () => {
    const onDayClick = vi.fn()
    setup({ onDayClick })
    await userEvent.click(cells()[10])
    expect(onDayClick).toHaveBeenCalledTimes(1)
  })

  it('tolerates empty-cell and day clicks without handlers', async () => {
    setup()
    await userEvent.click(cells()[10])
    await userEvent.click(screen.getByRole('button', { name: 'Saturday, December 12' }))
    expect(cells()).toHaveLength(35)
  })
})

describe('MonthCalendarView events', () => {
  it('shows timed pills with a time prefix in 12h by default', () => {
    setup()
    expect(screen.getByRole('button', { name: '9am Standup' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2:15pm Planning' })).toBeInTheDocument()
  })

  it('formats 12h edge hours (midnight, noon)', () => {
    setup({
      events: [
        ev('m', 'Midnight', new Date(2026, 11, 9, 0, 5), new Date(2026, 11, 9, 1, 0)),
        ev('n', 'Noon', new Date(2026, 11, 9, 12, 0), new Date(2026, 11, 9, 13, 0)),
      ],
    })
    expect(screen.getByRole('button', { name: '12:05am Midnight' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '12pm Noon' })).toBeInTheDocument()
  })

  it('respects use24h', () => {
    setup({ use24h: true })
    expect(screen.getByRole('button', { name: '09:00 Standup' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '14:15 Planning' })).toBeInTheDocument()
  })

  it('shows all-day events without a time and ahead of timed ones', () => {
    setup({
      events: [
        ev('t', 'Timed', new Date(2026, 11, 9, 8, 0), new Date(2026, 11, 9, 9, 0)),
        ev('d', 'Holiday', new Date(2026, 11, 9), new Date(2026, 11, 10), { allDay: true }),
      ],
    })
    const cell = screen
      .getByRole('button', { name: 'Wednesday, December 9' })
      .closest('[role="gridcell"]') as HTMLElement
    const names = within(cell)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? b.textContent)
    expect(names).toEqual(['Wednesday, December 9', 'Holiday', '8am Timed'])
  })

  it('puts an event spanning several days on each local day it covers', () => {
    setup({
      events: [ev('trip', 'Trip', new Date(2026, 11, 10, 18, 0), new Date(2026, 11, 12, 10, 0))],
    })
    expect(screen.getAllByRole('button', { name: /Trip/ })).toHaveLength(3)
  })

  it('treats an end at exactly local midnight as exclusive', () => {
    setup({
      events: [ev('x', 'Late', new Date(2026, 11, 10, 20, 0), new Date(2026, 11, 11, 0, 0))],
    })
    expect(screen.getAllByRole('button', { name: /Late/ })).toHaveLength(1)
  })

  it('places a zero-length event on its start day and ignores invalid dates', () => {
    setup({
      events: [
        ev('z', 'Instant', new Date(2026, 11, 10, 10, 0), new Date(2026, 11, 10, 10, 0)),
        { id: 'bad', title: 'Broken', start: 'nope', end: 'nope' },
      ],
    })
    expect(screen.getAllByRole('button', { name: /Instant/ })).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Broken/ })).not.toBeInTheDocument()
  })

  it('clips events that start before or end after the visible grid', () => {
    setup({
      events: [ev('long', 'Long', new Date(2026, 9, 1, 9, 0), new Date(2027, 1, 1, 9, 0))],
    })
    expect(screen.getAllByRole('button', { name: /Long/ })).toHaveLength(35)
  })

  it('omits events outside the grid entirely', () => {
    setup({
      events: [ev('far', 'Faraway', new Date(2026, 2, 3, 9, 0), new Date(2026, 2, 3, 10, 0))],
    })
    expect(screen.queryByRole('button', { name: /Faraway/ })).not.toBeInTheDocument()
  })

  it('orders same-start events by id', () => {
    const s = new Date(2026, 11, 9, 9, 0)
    const e = new Date(2026, 11, 9, 10, 0)
    setup({ events: [ev('2', 'Second', s, e), ev('1', 'First', s, e)] })
    const cell = screen
      .getByRole('button', { name: 'Wednesday, December 9' })
      .closest('[role="gridcell"]') as HTMLElement
    const pills = within(cell).getAllByRole('button').slice(1)
    expect(pills.map((p) => p.textContent)).toEqual(['9am First', '9am Second'])
  })

  it('calls onEventClick with the event', async () => {
    const onEventClick = vi.fn()
    setup({ onEventClick })
    await userEvent.click(screen.getByRole('button', { name: '9am Standup' }))
    expect(onEventClick).toHaveBeenCalledWith(EVENTS[0])
  })

  it('does not bubble a pill click into the day click', async () => {
    const onDayClick = vi.fn()
    setup({ onDayClick })
    await userEvent.click(screen.getByRole('button', { name: '9am Standup' }))
    expect(onDayClick).not.toHaveBeenCalled()
  })

  it('uses the event color variant', () => {
    setup()
    expect(screen.getByRole('button', { name: '2:15pm Planning' })).toHaveClass('bg-event-blue')
    expect(screen.getByRole('button', { name: '9am Standup' })).toHaveClass('bg-event-default')
  })
})

describe('MonthCalendarView overflow', () => {
  const MANY: readonly CalendarEvent[] = [1, 2, 3, 4, 5].map((n) =>
    ev(`e${n}`, `Event ${n}`, new Date(2026, 11, 9, 8 + n, 0), new Date(2026, 11, 9, 9 + n, 0)),
  )

  it('collapses events past maxEventsPerDay (default 3) into a "+N more" button', () => {
    setup({ events: MANY })
    expect(screen.getAllByRole('button', { name: /Event \d/ })).toHaveLength(3)
    const more = screen.getByRole('button', { name: '2 more events on Wednesday, December 9' })
    expect(more).toHaveTextContent('+2 more')
  })

  it('uses singular wording for one hidden event', () => {
    setup({ events: MANY, maxEventsPerDay: 4 })
    expect(
      screen.getByRole('button', { name: '1 more event on Wednesday, December 9' }),
    ).toBeInTheDocument()
  })

  it('shows no more button when everything fits', () => {
    setup({ events: MANY, maxEventsPerDay: 5 })
    expect(screen.queryByRole('button', { name: /more event/ })).not.toBeInTheDocument()
  })

  it('opens a popover listing the whole day and calls onEventClick, closing it', async () => {
    const onEventClick = vi.fn()
    setup({ events: MANY, onEventClick })
    await userEvent.click(screen.getByRole('button', { name: /more events on/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Wednesday, December 9' })
    const items = within(dialog).getAllByRole('button')
    expect(items).toHaveLength(5)
    await userEvent.click(within(dialog).getByRole('button', { name: /Event 5/ }))
    expect(onEventClick).toHaveBeenCalledWith(MANY[4])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('default popover lists all-day events without a time and works without onEventClick', async () => {
    const holiday = ev('h', 'Holiday', new Date(2026, 11, 9), new Date(2026, 11, 10), {
      allDay: true,
    })
    setup({ events: [...MANY, holiday] })
    await userEvent.click(screen.getByRole('button', { name: /more events on/ }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: /Event 4/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders the renderMorePopover slot with the day ctx', async () => {
    const renderMorePopover = vi.fn((ctx: { date: Date; events: readonly CalendarEvent[] }) => (
      <p>{`custom ${ctx.events.length} on ${ctx.date.getDate()}`}</p>
    ))
    setup({ events: MANY, renderMorePopover })
    await userEvent.click(screen.getByRole('button', { name: /more events on/ }))
    expect(await screen.findByText('custom 5 on 9')).toBeInTheDocument()
  })

  it('opening the more popover does not fire onDayClick', async () => {
    const onDayClick = vi.fn()
    setup({ events: MANY, onDayClick })
    await userEvent.click(screen.getByRole('button', { name: /more events on/ }))
    expect(onDayClick).not.toHaveBeenCalled()
  })

  it('closes the popover on Escape', async () => {
    setup({ events: MANY })
    await userEvent.click(screen.getByRole('button', { name: /more events on/ }))
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('MonthCalendarView selection', () => {
  it('ctrl+click toggles selection instead of calling onEventClick', async () => {
    const onEventClick = vi.fn()
    const onSelectedEventIdsChange = vi.fn()
    setup({ onEventClick, onSelectedEventIdsChange })
    const pill = screen.getByRole('button', { name: '9am Standup' })
    const user = userEvent.setup()
    await user.keyboard('{Control>}')
    await user.click(pill)
    await user.keyboard('{/Control}')
    expect(onEventClick).not.toHaveBeenCalled()
    expect(onSelectedEventIdsChange).toHaveBeenCalledWith(['a'])
    expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
    expect(pill).not.toHaveAttribute('aria-pressed')
  })

  it('meta+click toggles selection too', () => {
    const onSelectedEventIdsChange = vi.fn()
    setup({ onSelectedEventIdsChange })
    fireEvent.click(screen.getByRole('button', { name: '9am Standup' }), { metaKey: true })
    expect(onSelectedEventIdsChange).toHaveBeenCalledWith(['a'])
  })

  it('a plain click toggles while a selection exists, calls onEventClick otherwise', async () => {
    const onEventClick = vi.fn()
    setup({ onEventClick, defaultSelectedEventIds: ['a'] })
    await userEvent.click(screen.getByRole('button', { name: '2:15pm Planning' }))
    expect(onEventClick).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: sel('2:15pm Planning') })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: sel('2:15pm Planning') }))
    await userEvent.click(screen.getByRole('button', { name: sel('9am Standup') }))
    await userEvent.click(screen.getByRole('button', { name: '9am Standup' }))
    expect(onEventClick).toHaveBeenCalledTimes(1)
  })

  it('supports controlled selectedEventIds', () => {
    setup({ selectedEventIds: ['b'] })
    expect(screen.getByRole('button', { name: sel('2:15pm Planning') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '9am Standup' })).toBeInTheDocument()
  })

  it('Escape clears the selection; Escape with none is a no-op', async () => {
    const onChange = vi.fn()
    setup({ defaultSelectedEventIds: ['a'], onSelectedEventIdsChange: onChange })
    await userEvent.keyboard('{Escape}')
    expect(onChange).toHaveBeenCalledWith([])
    expect(screen.queryByRole('button', { name: /selected/ })).not.toBeInTheDocument()
    onChange.mockClear()
    await userEvent.keyboard('{Escape}')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('Escape that something else already handled keeps the selection', () => {
    const swallow = (e: KeyboardEvent): void => e.preventDefault()
    window.addEventListener('keydown', swallow)
    const onChange = vi.fn()
    setup({ defaultSelectedEventIds: ['a'], onSelectedEventIdsChange: onChange })
    fireEvent.keyDown(window, { key: 'Escape', cancelable: true })
    window.removeEventListener('keydown', swallow)
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
  })

  it('Escape from a field outside the calendar keeps the selection', () => {
    const onChange = vi.fn()
    render(
      <>
        <input aria-label="elsewhere" />
        <MonthCalendarView
          date={DATE}
          events={EVENTS}
          defaultSelectedEventIds={['a']}
          onSelectedEventIdsChange={onChange}
        />
      </>,
    )
    fireEvent.keyDown(screen.getByLabelText('elsewhere'), { key: 'Escape' })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.keyDown(screen.getByRole('button', { name: sel('9am Standup') }), { key: 'Escape' })
    expect(onChange).toHaveBeenCalledWith([])
  })

  it('other keys leave the selection alone', async () => {
    setup({ defaultSelectedEventIds: ['a'] })
    await userEvent.keyboard('x')
    expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
  })

  it('a click on empty cell space clears the selection instead of opening the day', async () => {
    const onDayClick = vi.fn()
    setup({ defaultSelectedEventIds: ['a'], onDayClick })
    await userEvent.click(cells()[10])
    expect(onDayClick).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /selected/ })).not.toBeInTheDocument()
  })

  it('renders the toolbar slot in a labelled toolbar only while something is selected', async () => {
    const toolbar = vi.fn(() => <button type="button">Act</button>)
    setup({ selectionToolbar: toolbar })
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '9am Standup' }), { ctrlKey: true })
    const bar = screen.getByRole('toolbar', { name: 'Selected events' })
    expect(within(bar).getByRole('button', { name: 'Act' })).toBeInTheDocument()
  })

  it('renders no toolbar without a slot', () => {
    setup({ defaultSelectedEventIds: ['a'] })
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })

  it.each([
    ['Enter', { ctrlKey: true }],
    ['Enter', { metaKey: true }],
    [' ', { ctrlKey: true }],
  ] as const)('%j with a modifier toggles selection, as on a week chip', (key, modifier) => {
    const onSelectedEventIdsChange = vi.fn()
    const onEventClick = vi.fn()
    setup({ onSelectedEventIdsChange, onEventClick })
    const pill = screen.getByRole('button', { name: '9am Standup' })
    // fireEvent returns false when prevented, so no click follows to undo the toggle.
    expect(fireEvent.keyDown(pill, { key, ...modifier })).toBe(false)
    expect(onSelectedEventIdsChange).toHaveBeenCalledTimes(1)
    expect(onEventClick).not.toHaveBeenCalled()
  })

  it('leaves a plain Enter and other modified keys to the browser', () => {
    const onSelectedEventIdsChange = vi.fn()
    setup({ onSelectedEventIdsChange })
    const pill = screen.getByRole('button', { name: '9am Standup' })
    expect(fireEvent.keyDown(pill, { key: 'Enter' })).toBe(true)
    expect(fireEvent.keyDown(pill, { key: 'a', ctrlKey: true })).toBe(true)
    expect(onSelectedEventIdsChange).not.toHaveBeenCalled()
  })

  it.each(['Enter', ' '])('a held %j with a modifier toggles selection once', (key) => {
    const onSelectedEventIdsChange = vi.fn()
    setup({ onSelectedEventIdsChange })
    const pill = screen.getByRole('button', { name: '9am Standup' })
    fireEvent.keyDown(pill, { key, ctrlKey: true })
    // Still prevented, so the auto-repeat raises no click either.
    expect(fireEvent.keyDown(pill, { key, ctrlKey: true, repeat: true })).toBe(false)
    expect(onSelectedEventIdsChange).toHaveBeenCalledTimes(1)
  })

  describe('long press', () => {
    beforeEach(() => {
      vi.useFakeTimers({
        toFake: ['Date', 'setTimeout', 'clearTimeout'],
      })
    })

    it('toggles after a touch is held 500ms and swallows the trailing click', () => {
      const onEventClick = vi.fn()
      setup({ onEventClick })
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'touch', clientX: 5, clientY: 5 })
      act(() => {
        vi.advanceTimersByTime(499)
      })
      expect(screen.queryByRole('button', { name: /selected/ })).not.toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
      fireEvent.pointerUp(pill, { pointerType: 'touch' })
      fireEvent.click(pill)
      expect(onEventClick).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
    })

    it('swallows a release click that lands on another pill, so the pressed pill stays selected (#309)', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'touch', clientX: 5, clientY: 5 })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
      fireEvent.pointerUp(pill, { pointerType: 'touch' })
      // The toolbar shifted the grid, so the release lands on another pill.
      fireEvent.click(screen.getByRole('button', { name: '2:15pm Planning' }))
      expect(screen.getByRole('button', { name: '2:15pm Planning' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
    })

    it('swallows a release click that lands on a cell instead of clearing the selection (#309)', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'touch' })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      fireEvent.pointerUp(pill, { pointerType: 'touch' })
      fireEvent.click(cells()[10]!)
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
      // One-shot: the next ordinary click is not swallowed.
      fireEvent.click(cells()[10]!)
      expect(screen.queryByRole('button', { name: /selected/ })).not.toBeInTheDocument()
    })

    it('prevents the context menu a touch long press raises (#310)', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      expect(fireEvent.contextMenu(pill)).toBe(true)
      fireEvent.pointerDown(pill, { pointerType: 'touch' })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(fireEvent.contextMenu(pill)).toBe(false)
    })

    it('prevents a context menu that arrives while the long press is pending (#314)', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'touch' })
      act(() => {
        vi.advanceTimersByTime(400)
      })
      expect(fireEvent.contextMenu(pill)).toBe(false)
      // The contextmenu did not cancel the timer: the long press still fires.
      expect(screen.queryByRole('button', { name: /selected/ })).not.toBeInTheDocument()
      act(() => {
        vi.advanceTimersByTime(100)
      })
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
    })

    it('leaves a mouse right-click alone (#314)', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'mouse' })
      expect(fireEvent.contextMenu(pill)).toBe(true)
    })

    it('leaves a keyboard context menu alone after a long press (#310)', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'touch' })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      fireEvent.keyDown(pill, { key: 'F10', shiftKey: true })
      expect(fireEvent.contextMenu(pill)).toBe(true)
    })

    it('leaves the context menu alone after a later pointerdown (#310)', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'touch' })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      fireEvent.pointerDown(pill, { pointerType: 'mouse' })
      expect(fireEvent.contextMenu(pill)).toBe(true)
    })

    it('disarms the click guard on unmount', () => {
      const { unmount } = setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'touch' })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      unmount()
      expect(fireEvent.click(document.body)).toBe(true)
    })

    it('a later pointerdown re-arms the click after a long press', () => {
      const onEventClick = vi.fn()
      setup({ onEventClick, defaultSelectedEventIds: [] })
      const pill = screen.getByRole('button', { name: '2:15pm Planning' })
      fireEvent.pointerDown(pill, { pointerType: 'touch' })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      fireEvent.pointerUp(pill)
      fireEvent.pointerDown(pill, { pointerType: 'mouse' })
      fireEvent.pointerUp(pill)
      fireEvent.click(screen.getByRole('button', { name: sel('2:15pm Planning') }))
      expect(screen.getByRole('button', { name: '2:15pm Planning' })).toBeInTheDocument()
    })

    it('cancels when the pointer moves, lifts, is cancelled or leaves', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      const attempt = (end: () => void) => {
        fireEvent.pointerDown(pill, { pointerType: 'touch', clientX: 10, clientY: 10 })
        end()
        act(() => {
          vi.advanceTimersByTime(600)
        })
        expect(screen.queryByRole('button', { name: /selected/ })).not.toBeInTheDocument()
      }
      attempt(() => fireEvent.pointerMove(pill, { clientX: 40, clientY: 10 }))
      attempt(() => fireEvent.pointerUp(pill))
      attempt(() => fireEvent.pointerCancel(pill))
      attempt(() => fireEvent.pointerLeave(pill))
    })

    it('ignores tiny jitter and moves with no press in progress', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerMove(pill, { clientX: 1, clientY: 1 })
      fireEvent.pointerDown(pill, { pointerType: 'touch', clientX: 10, clientY: 10 })
      fireEvent.pointerMove(pill, { clientX: 12, clientY: 11 })
      act(() => {
        vi.advanceTimersByTime(500)
      })
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
    })

    it('does not long-press for mouse pointers', () => {
      setup()
      const pill = screen.getByRole('button', { name: '9am Standup' })
      fireEvent.pointerDown(pill, { pointerType: 'mouse' })
      act(() => {
        vi.advanceTimersByTime(600)
      })
      expect(screen.queryByRole('button', { name: /selected/ })).not.toBeInTheDocument()
    })

    it('clears a pending press on unmount', () => {
      const { unmount } = setup()
      fireEvent.pointerDown(screen.getByRole('button', { name: '9am Standup' }), {
        pointerType: 'touch',
      })
      unmount()
      expect(() => vi.advanceTimersByTime(600)).not.toThrow()
    })
  })

  describe('toolbar actions', () => {
    function Harness(props: Partial<MonthCalendarViewProps>) {
      return (
        <MonthCalendarView
          date={DATE}
          events={EVENTS}
          defaultSelectedEventIds={['a', 'b']}
          selectionToolbar={(ctx) => (
            <>
              <span data-testid="count">{ctx.selectedEvents.length}</span>
              <button type="button" onClick={() => ctx.moveByDays(1)}>
                Next day
              </button>
              <button type="button" onClick={() => ctx.moveByDays(-2)}>
                Back two
              </button>
              <button type="button" onClick={ctx.deleteSelected}>
                Delete
              </button>
              <button type="button" onClick={() => ctx.editSelected({ color: 'red' })}>
                Red
              </button>
              <button type="button" onClick={ctx.clear}>
                Clear
              </button>
            </>
          )}
          {...props}
        />
      )
    }

    it('exposes the selected events', () => {
      render(<Harness />)
      expect(screen.getByTestId('count')).toHaveTextContent('2')
    })

    it('moveByDays shifts start/end by local days, emits instants and updates the grid', async () => {
      const onEventMove = vi.fn()
      render(<Harness onEventMove={onEventMove} />)
      await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
      expect(onEventMove).toHaveBeenCalledTimes(2)
      const moved = onEventMove.mock.calls[0][0] as CalendarEvent
      expect(moved.id).toBe('a')
      expect(moved.start).toBe(new Date(2026, 11, 9, 9, 0).toISOString())
      expect(moved.end).toBe(new Date(2026, 11, 9, 9, 30).toISOString())
      const dec9 = screen
        .getByRole('button', { name: 'Wednesday, December 9' })
        .closest('[role="gridcell"]') as HTMLElement
      expect(within(dec9).getByRole('button', { name: sel('9am Standup') })).toBeVisible()
    })

    it('moveByDays crosses a month boundary with calendar arithmetic', async () => {
      const onEventMove = vi.fn()
      render(
        <Harness
          events={[ev('q', 'Edge', new Date(2026, 11, 1, 23, 0), new Date(2026, 11, 2, 1, 0))]}
          defaultSelectedEventIds={['q']}
          onEventMove={onEventMove}
        />,
      )
      await userEvent.click(screen.getByRole('button', { name: 'Back two' }))
      const moved = onEventMove.mock.calls[0][0] as CalendarEvent
      expect(moved.start).toBe(new Date(2026, 10, 29, 23, 0).toISOString())
      expect(moved.end).toBe(new Date(2026, 11, 0, 1, 0).toISOString())
    })

    it('moveByDays works without onEventMove', async () => {
      render(<Harness />)
      await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
      expect(screen.getAllByRole('button', { name: /selected/ })).toHaveLength(2)
    })

    it('deleteSelected calls onEventDelete per event, removes them and clears selection', async () => {
      const onEventDelete = vi.fn()
      render(<Harness onEventDelete={onEventDelete} />)
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
      expect(onEventDelete).toHaveBeenCalledTimes(2)
      expect(onEventDelete.mock.calls.map((c) => (c[0] as CalendarEvent).id)).toEqual(['a', 'b'])
      expect(screen.queryByRole('button', { name: /Standup/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    })

    it('deleteSelected works without onEventDelete', async () => {
      render(<Harness />)
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
      expect(screen.queryByRole('button', { name: /Planning/ })).not.toBeInTheDocument()
    })

    it('editSelected patches each event, calls onEventEdit and recolors the pill', async () => {
      const onEventEdit = vi.fn()
      render(<Harness onEventEdit={onEventEdit} />)
      await userEvent.click(screen.getByRole('button', { name: 'Red' }))
      expect(onEventEdit).toHaveBeenCalledTimes(2)
      expect(onEventEdit.mock.calls[0][0]).toEqual({ ...EVENTS[0], color: 'red' })
      expect(screen.getByRole('button', { name: sel('9am Standup') })).toHaveClass('bg-event-red')
    })

    it('only touches selected events', async () => {
      const onEventEdit = vi.fn()
      render(<Harness defaultSelectedEventIds={['a']} onEventEdit={onEventEdit} />)
      await userEvent.click(screen.getByRole('button', { name: 'Red' }))
      expect(onEventEdit).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('button', { name: '2:15pm Planning' })).toHaveClass('bg-event-blue')
    })

    it('editSelected works without onEventEdit', async () => {
      render(<Harness />)
      await userEvent.click(screen.getByRole('button', { name: 'Red' }))
      expect(screen.getByRole('button', { name: sel('2:15pm Planning') })).toHaveClass(
        'bg-event-red',
      )
    })

    it('clear empties the selection and hides the toolbar', async () => {
      render(<Harness />)
      await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
      expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
    })

    it('re-seeds local events when the events prop identity changes', () => {
      const { rerender } = render(<Harness />)
      rerender(
        <Harness
          events={[ev('n', 'Fresh', new Date(2026, 11, 9, 9, 0), new Date(2026, 11, 9, 10, 0))]}
        />,
      )
      expect(screen.getByRole('button', { name: '9am Fresh' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Standup/ })).not.toBeInTheDocument()
    })

    it('ignores selected ids that no longer match an event', () => {
      render(<Harness defaultSelectedEventIds={['ghost', 'a']} />)
      expect(screen.getByTestId('count')).toHaveTextContent('1')
    })

    it('opens a clicked event when every selected id is gone', () => {
      const onEventClick = vi.fn()
      render(<Harness defaultSelectedEventIds={['ghost']} onEventClick={onEventClick} />)
      fireEvent.click(screen.getByRole('button', { name: '9am Standup' }))
      expect(onEventClick).toHaveBeenCalledTimes(1)
    })

    it('treats a day click as a plain one, with no toolbar, when every selected id is gone', async () => {
      const onDayClick = vi.fn()
      render(<Harness defaultSelectedEventIds={['ghost']} onDayClick={onDayClick} />)
      expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
      await userEvent.click(cells()[10])
      expect(onDayClick).toHaveBeenCalledTimes(1)
    })

    describe('locked events', () => {
      const FIXED = ev('x', 'Shift', new Date(2026, 11, 10, 8, 0), new Date(2026, 11, 10, 16, 0), {
        locked: true,
      })
      const WITH_FIXED = [...EVENTS, FIXED]
      const ids = (fn: ReturnType<typeof vi.fn>): string[] =>
        fn.mock.calls.map((c) => (c[0] as CalendarEvent).id)
      function lockedHarness(props: Partial<MonthCalendarViewProps>) {
        return render(
          <Harness events={WITH_FIXED} defaultSelectedEventIds={['a', 'x']} {...props} />,
        )
      }

      it('without confirmLockedChange, every toolbar action skips locked events', async () => {
        const onEventMove = vi.fn()
        const onEventEdit = vi.fn()
        const onEventDelete = vi.fn()
        lockedHarness({ onEventMove, onEventEdit, onEventDelete })
        await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
        await userEvent.click(screen.getByRole('button', { name: 'Red' }))
        expect(ids(onEventMove)).toEqual(['a'])
        expect(ids(onEventEdit)).toEqual(['a'])
        expect(screen.getByRole('button', { name: sel('8am Shift') })).not.toHaveClass(
          'bg-event-red',
        )
        await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
        expect(ids(onEventDelete)).toEqual(['a'])
        expect(screen.getByRole('button', { name: '8am Shift' })).toBeInTheDocument()
      })

      it('true applies the action to locked events too, asking with only the locked ones', async () => {
        const confirmLockedChange = vi.fn(() => true)
        const onEventDelete = vi.fn()
        lockedHarness({ confirmLockedChange, onEventDelete })
        await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
        expect(confirmLockedChange).toHaveBeenCalledExactlyOnceWith({
          action: 'delete',
          events: [FIXED],
        })
        expect(ids(onEventDelete)).toEqual(['a', 'x'])
        expect(screen.queryByRole('button', { name: /Shift/ })).not.toBeInTheDocument()
      })

      it('true moves and edits locked events, naming the action', async () => {
        const confirmLockedChange = vi.fn((_ctx: LockedChangeContext) => true)
        const onEventMove = vi.fn()
        const onEventEdit = vi.fn()
        lockedHarness({ confirmLockedChange, onEventMove, onEventEdit })
        await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
        await userEvent.click(screen.getByRole('button', { name: 'Red' }))
        expect(confirmLockedChange.mock.calls.map((c) => c[0])).toEqual([
          { action: 'move', events: [FIXED] },
          {
            action: 'edit',
            events: [
              {
                ...FIXED,
                start: new Date(2026, 11, 11, 8, 0).toISOString(),
                end: new Date(2026, 11, 11, 16, 0).toISOString(),
              },
            ],
          },
        ])
        expect(ids(onEventMove)).toEqual(['a', 'x'])
        expect(ids(onEventEdit)).toEqual(['a', 'x'])
        expect(screen.getByRole('button', { name: sel('8am Shift') })).toHaveClass('bg-event-red')
      })

      it('false applies the action to the unlocked events only', async () => {
        const onEventMove = vi.fn()
        lockedHarness({ confirmLockedChange: () => false, onEventMove })
        await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
        expect(ids(onEventMove)).toEqual(['a'])
        const dec10 = screen
          .getByRole('button', { name: 'Thursday, December 10' })
          .closest('[role="gridcell"]') as HTMLElement
        expect(within(dec10).getByRole('button', { name: sel('8am Shift') })).toBeVisible()
      })

      it('a patch that only unlocks still counts as an edit', async () => {
        const confirmLockedChange = vi.fn(() => false)
        const onEventEdit = vi.fn()
        render(
          <MonthCalendarView
            date={DATE}
            events={WITH_FIXED}
            defaultSelectedEventIds={['x']}
            confirmLockedChange={confirmLockedChange}
            onEventEdit={onEventEdit}
            selectionToolbar={(ctx) => (
              <button type="button" onClick={() => ctx.editSelected({ locked: false })}>
                Unlock all
              </button>
            )}
          />,
        )
        await userEvent.click(screen.getByRole('button', { name: 'Unlock all' }))
        expect(confirmLockedChange).toHaveBeenCalledWith({ action: 'edit', events: [FIXED] })
        expect(onEventEdit).not.toHaveBeenCalled()
      })

      it('never asks when the selection holds no locked event', async () => {
        const confirmLockedChange = vi.fn(() => false)
        const onEventDelete = vi.fn()
        render(
          <Harness
            events={WITH_FIXED}
            confirmLockedChange={confirmLockedChange}
            onEventDelete={onEventDelete}
          />,
        )
        await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
        expect(confirmLockedChange).not.toHaveBeenCalled()
        expect(ids(onEventDelete)).toEqual(['a', 'b'])
      })

      it('an async confirm changes nothing until it resolves', async () => {
        let answer: (ok: boolean) => void = () => {}
        const onEventDelete = vi.fn()
        lockedHarness({
          confirmLockedChange: () =>
            new Promise<boolean>((r) => {
              answer = r
            }),
          onEventDelete,
        })
        await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
        expect(onEventDelete).not.toHaveBeenCalled()
        expect(screen.getByRole('button', { name: sel('9am Standup') })).toBeInTheDocument()
        expect(screen.getByRole('toolbar')).toBeInTheDocument()
        await act(async () => answer(true))
        expect(ids(onEventDelete)).toEqual(['a', 'x'])
        expect(screen.queryByRole('button', { name: /Shift/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
      })
    })
  })
})

describe('MonthCalendarView colorHex (#277)', () => {
  const imported = ev(
    'i',
    'Imported',
    new Date(2026, 11, 10, 9, 0),
    new Date(2026, 11, 10, 10, 0),
    {
      color: 'blue',
      colorHex: '#F6BF26',
    },
  )

  it('paints a pill in the custom colour with the readable text colour', () => {
    setup({ events: [imported] })
    expect(screen.getByRole('button', { name: '9am Imported' })).toHaveStyle({
      backgroundColor: '#f6bf26',
      color: '#000000',
    })
  })

  it('an invalid colorHex leaves the pill on its variant', () => {
    setup({ events: [{ ...imported, colorHex: '#nope' }] })
    const pill = screen.getByRole('button', { name: '9am Imported' })
    expect(pill).toHaveClass('bg-event-blue')
    expect(pill.style.backgroundColor).toBe('')
  })

  it('paints the more-popover rows too', async () => {
    const many = [1, 2, 3].map((n) =>
      ev(
        `m${n}`,
        `Event ${n}`,
        new Date(2026, 11, 10, 10 + n, 0),
        new Date(2026, 11, 10, 11 + n, 0),
      ),
    )
    setup({ events: [imported, ...many] })
    await userEvent.click(screen.getByRole('button', { name: /more event/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('button', { name: /Imported/ })).toHaveStyle({
      backgroundColor: '#f6bf26',
      color: '#000000',
    })
  })
})

describe('MonthCalendarView colorHex review fixes (#277)', () => {
  const imported = ev(
    'i',
    'Imported',
    new Date(2026, 11, 10, 9, 0),
    new Date(2026, 11, 10, 10, 0),
    {
      color: 'blue',
      colorHex: '#F6BF26',
    },
  )

  // #295: `--ring` alone measured 1.2-2.5:1 against named fills. Two inset bands as on a chip
  // (#288): `--ring` at the edge against the page, the text colour inside it against the fill.
  const BANDS =
    'focus-visible:shadow-[inset_0_0_0_1px_rgb(var(--ring)),inset_0_0_0_3px_currentColor]'

  it.each([
    ['a custom', [imported], '9am Imported'],
    ['a named', EVENTS, '2:15pm Planning'],
  ])('%s pill draws two inset focus bands and no ring utility', (_, events, name) => {
    setup({ events })
    const pill = screen.getByRole('button', { name })
    expect(pill).toHaveClass(BANDS)
    expect(Array.from(pill.classList).filter((t) => t.startsWith('focus-visible:ring'))).toEqual([])
    // Forced colours drop box-shadows and repaint a transparent outline (#293), inside the pill.
    expect(pill).toHaveClass(
      'focus-visible:outline-2',
      'focus-visible:outline-transparent',
      'focus-visible:-outline-offset-2',
    )
  })

  it('a selected pill keeps its outset ring beside the focus bands', () => {
    setup({ events: [imported], defaultSelectedEventIds: ['i'] })
    const pill = screen.getByRole('button', { name: sel('9am Imported') })
    expect(pill).toHaveClass('ring-2', 'ring-ring', 'ring-offset-1', BANDS)
  })

  it('editSelected with a color patch clears colorHex explicitly', async () => {
    const onEventEdit = vi.fn()
    setup({
      events: [imported],
      defaultSelectedEventIds: ['i'],
      onEventEdit,
      selectionToolbar: (ctx) => (
        <button type="button" onClick={() => ctx.editSelected({ color: 'red' })}>
          Paint red
        </button>
      ),
    })
    await userEvent.click(screen.getByRole('button', { name: 'Paint red' }))
    const saved = onEventEdit.mock.calls[0]![0] as CalendarEvent
    expect(saved.color).toBe('red')
    expect(Object.keys(saved)).toContain('colorHex')
    expect(saved.colorHex).toBeUndefined()
    const pill = screen.getByRole('button', { name: sel('9am Imported') })
    expect(pill).toHaveClass('bg-event-red')
    expect(pill.style.backgroundColor).toBe('')
  })
})
