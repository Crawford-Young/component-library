import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent, LockedChangeContext } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// Wednesday 2026-05-06; its week runs Sunday 3 to Saturday 9.
const WED = '2026-05-06'
const DAYS = 7

function at(time: string): void {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${WED}T${time}:00`))
}

function ev(id: string, hour: string, extra: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id,
    title: `Event ${id}`,
    start: `${WED}T${hour}:00`,
    end: `${WED}T${hour.slice(0, 2)}:45:00`,
    ...extra,
  }
}

const creators = (): HTMLElement[] => screen.queryAllByRole('button', { name: /^New event on / })
const creator = (day: string): HTMLElement =>
  screen.getByRole('button', { name: `New event on ${day}` })
const trigger = (id: string): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^Event ${id}`) })
const header = (name: string): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^${name}$`) })
const tabStops = (): HTMLElement[] => creators().filter((b) => b.tabIndex === 0)
const hhmm = (iso: string): string => new Date(iso).toTimeString().slice(0, 5)

async function createFrom(user: UserEvent, day: string): Promise<void> {
  act(() => creator(day).focus())
  await user.keyboard('{Enter}')
  await user.type(screen.getByLabelText('Event title'), 'Lunch')
  await user.keyboard('{Enter}')
}

afterEach(() => {
  vi.useRealTimers()
})

describe('keyboard create control', () => {
  it('is absent without onEventCreate', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} />)
    expect(creators()).toHaveLength(0)
  })

  it('is one tab stop across the days, on today when shown', () => {
    at('10:07')
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
    expect(creators()).toHaveLength(DAYS)
    expect(tabStops()).toEqual([creator('Wednesday, May 6')])
  })

  it('takes the first day when today is not shown', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
    expect(tabStops()).toEqual([creator('Sunday, May 3')])
  })

  it('moves between days with the arrow keys and stops at the ends', async () => {
    const user = userEvent.setup()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
    act(() => creator('Sunday, May 3').focus())
    await user.keyboard('{ArrowLeft}')
    expect(creator('Sunday, May 3')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(creator('Monday, May 4')).toHaveFocus()
    expect(tabStops()).toEqual([creator('Monday, May 4')])
    await user.keyboard('{ArrowLeft}')
    expect(creator('Sunday, May 3')).toHaveFocus()
    await user.keyboard('a')
    expect(creator('Sunday, May 3')).toHaveFocus()
  })

  it('keeps one tab stop when fewer days are shown than the focused one', () => {
    const { rerender } = render(
      <WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />,
    )
    act(() => creator('Saturday, May 9').focus())
    rerender(
      <WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={1} onEventCreate={vi.fn()} />,
    )
    expect(tabStops()).toHaveLength(1)
  })

  it('puts focus in the popover and Escape hands it back', async () => {
    const user = userEvent.setup()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
    act(() => creator('Monday, May 4').focus())
    await user.keyboard(' ')
    expect(screen.getByRole('dialog', { name: 'New event' })).toContainElement(
      document.activeElement as HTMLElement,
    )
    await user.keyboard('{Escape}')
    await vi.waitFor(() => expect(creator('Monday, May 4')).toHaveFocus())
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('does not take focus when a popover opened another way closes', async () => {
    const user = userEvent.setup()
    const slot = { start: `${WED}T09:00:00`, end: `${WED}T10:00:00` }
    const props = { defaultWeekStart: WED, events: [], onEventCreate: vi.fn() }
    const { rerender } = render(<WeekCalendarView {...props} />)
    rerender(<WeekCalendarView {...props} createRequest={{ slot }} />)
    await user.keyboard('{Escape}')
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
    expect(document.body).toHaveFocus()
  })

  it.each([
    ['now rounded up on today', '10:07', 'Wednesday, May 6', {}, '10:15', '11:15'],
    ['now on a slot boundary', '10:30', 'Wednesday, May 6', {}, '10:30', '11:30'],
    ['9:00 on another day', '10:07', 'Monday, May 4', {}, '09:00', '10:00'],
    ['9:00 today before the window', '06:00', 'Wednesday, May 6', {}, '09:00', '10:00'],
    ['inside the last hour', '21:50', 'Wednesday, May 6', {}, '21:00', '22:00'],
    ['the window start', '10:07', 'Monday, May 4', { hourStart: 12 }, '12:00', '13:00'],
  ])('creates an hour at %s', async (_, now, day, props, start, end) => {
    at(now)
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const onEventCreate = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[]}
        onEventCreate={onEventCreate}
        {...props}
      />,
    )
    await createFrom(user, day)
    const created = onEventCreate.mock.calls[0]![0] as CalendarEvent
    expect([hhmm(created.start), hhmm(created.end)]).toEqual([start, end])
  })
})

describe('focus after a delete', () => {
  const EVENTS = [ev('a', '09:00'), ev('b', '11:00'), ev('c', '13:00')]

  async function deleteFromPopover(user: UserEvent, id: string): Promise<void> {
    act(() => trigger(id).focus())
    await user.keyboard('{Enter}')
    act(() => within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }).focus())
    await user.keyboard('{Enter}')
  }

  function view(events: CalendarEvent[] = EVENTS): void {
    render(<WeekCalendarView defaultWeekStart={WED} events={events} onEventDelete={vi.fn()} />)
  }

  it('goes to the next chip of that day in time order', async () => {
    const user = userEvent.setup()
    view([EVENTS[2]!, EVENTS[0]!, EVENTS[1]!])
    await deleteFromPopover(user, 'b')
    expect(trigger('c')).toHaveFocus()
  })

  it('goes to the previous chip after the last one', async () => {
    const user = userEvent.setup()
    view()
    await deleteFromPopover(user, 'c')
    expect(trigger('b')).toHaveFocus()
  })

  it('goes to the day header when the day has no other chip', async () => {
    const user = userEvent.setup()
    view([EVENTS[0]!])
    await deleteFromPopover(user, 'a')
    expect(header('Wed 6')).toHaveFocus()
  })

  it('follows a quick delete by keyboard', async () => {
    const user = userEvent.setup()
    view()
    act(() => screen.getAllByRole('button', { name: 'Quick delete' })[0]!.focus())
    await user.keyboard('{Enter}')
    expect(trigger('b')).toHaveFocus()
  })

  it('leaves a pointer delete as it was', async () => {
    const user = userEvent.setup()
    view()
    await user.click(screen.getAllByRole('button', { name: 'Quick delete' })[0]!)
    expect(screen.queryByRole('button', { name: /^Event a/ })).toBeNull()
    expect(document.body).toHaveFocus()
  })

  function toolbarView(
    selected: string,
    events: CalendarEvent[],
    confirm?: (ctx: LockedChangeContext) => Promise<boolean>,
  ): void {
    render(
      <>
        <input aria-label="Elsewhere" />
        <WeekCalendarView
          defaultWeekStart={WED}
          events={events}
          defaultSelectedEventIds={[selected]}
          confirmLockedChange={confirm}
          selectionToolbar={(ctx) => (
            <button type="button" onClick={ctx.deleteSelected}>
              Delete selected
            </button>
          )}
        />
      </>,
    )
  }

  it('follows the selection toolbar', async () => {
    const user = userEvent.setup()
    toolbarView('a', EVENTS)
    act(() => screen.getByRole('button', { name: 'Delete selected' }).focus())
    await user.keyboard('{Enter}')
    expect(trigger('b')).toHaveFocus()
  })

  it('stays put when a locked selection refuses the delete', async () => {
    const user = userEvent.setup()
    toolbarView('a', [ev('a', '09:00', { locked: true })])
    act(() => screen.getByRole('button', { name: 'Delete selected' }).focus())
    await user.keyboard('{Enter}')
    expect(trigger('a')).toBeVisible()
    expect(trigger('a')).not.toHaveFocus()
  })

  it('goes to the grid when the deleted event is on no shown day', async () => {
    const user = userEvent.setup()
    const away = ev('z', '09:00', {
      start: '2026-06-01T09:00:00',
      end: '2026-06-01T10:00:00',
    })
    toolbarView('z', [away])
    act(() => screen.getByRole('button', { name: 'Delete selected' }).focus())
    await user.keyboard('{Enter}')
    const grid = document.activeElement as HTMLElement
    expect(grid).toContainElement(document.querySelector('[data-chip-layer]') as HTMLElement)
    fireEvent.blur(grid)
    expect(grid).not.toHaveAttribute('tabindex')
  })

  it('does not take focus from somewhere else', async () => {
    const user = userEvent.setup()
    let answer: (ok: boolean) => void = () => {}
    toolbarView(
      'a',
      [ev('a', '09:00', { locked: true }), EVENTS[1]!],
      () => new Promise((resolve) => (answer = resolve)),
    )
    act(() => screen.getByRole('button', { name: 'Delete selected' }).focus())
    await user.keyboard('{Enter}')
    act(() => screen.getByLabelText('Elsewhere').focus())
    await act(async () => answer(true))
    expect(screen.getByLabelText('Elsewhere')).toHaveFocus()
  })
})

describe('today and layers', () => {
  it('marks today in the header, forced colours included', () => {
    at('10:07')
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} />)
    expect(header('Wed 6')).toHaveAttribute('aria-current', 'date')
    expect(header('Wed 6').querySelector('div:last-child')).toHaveClass('forced-colors:underline')
    expect(header('Tue 5')).not.toHaveAttribute('aria-current')
    expect(header('Tue 5').querySelector('div:last-child')).not.toHaveClass(
      'forced-colors:underline',
    )
  })

  it('paints the sleep band under the chips and the time line', () => {
    at('10:07')
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[]}
        sleepEnabled
        sleepStart={23}
        sleepEnd={7}
      />,
    )
    const column = document.querySelector('[data-testid="time-indicator"]')!.parentElement!
    const layer = column.querySelector('[data-chip-layer]')!
    for (const band of column.querySelectorAll('[data-testid="sleep-region"]')) {
      expect(band).not.toHaveClass('z-10')
      expect(band.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
  })

  it('keeps the create popover within a narrow screen', async () => {
    const user = userEvent.setup()
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
    act(() => creator('Monday, May 4').focus())
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'New event' })).toHaveClass(
      'max-w-[calc(100vw-1rem)]',
    )
  })
})
