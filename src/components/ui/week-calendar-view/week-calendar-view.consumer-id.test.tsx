import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from './week-calendar-view'

// #460: the view marks the pieces it draws with an id suffix, `:recur:<date>` on a series
// instance and `:overflow:<date>` on a later day's continuation. A consumer's own id that merely
// contains `:recur:` or `:overflow:` is not such a piece: it renders, drags and edits as an
// ordinary event, and every handler receives that id unchanged.
const WEEK = '2026-05-03'
const SUBSTRINGS = [':recur:', ':overflow:'] as const

function eventWithId(id: string): CalendarEvent {
  return { id, title: 'Planning', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' }
}

function renderView(
  evts: CalendarEvent[],
  extra: Partial<WeekCalendarViewProps> = {},
): ReturnType<typeof render> {
  return render(
    <WeekCalendarView
      defaultWeekStart={WEEK}
      events={evts}
      hourStart={8}
      hourCount={14}
      hourHeight={56}
      {...extra}
    />,
  )
}

function drag(chip: HTMLElement): void {
  fireEvent.pointerDown(chip, { pointerId: 1, clientX: 100, clientY: 100 })
  // Past the drag slop, so the press engages a move.
  fireEvent.pointerMove(chip, { pointerId: 1, clientX: 100, clientY: 120 })
  fireEvent.pointerUp(chip, { pointerId: 1 })
}

describe.each(SUBSTRINGS)("WeekCalendarView consumer id holding '%s' (#460)", (marker) => {
  const id = `team${marker}planning`

  it('renders one chip with its own popover slot', async () => {
    renderView([eventWithId(id)], { renderEventPopover: () => <span>custom popover</span> })
    const chips = screen.getAllByRole('button', { name: /planning/i })
    expect(chips).toHaveLength(1)
    await userEvent.click(chips[0]!)
    expect(screen.getByText('custom popover')).toBeInTheDocument()
  })

  it('drags as an ordinary event, moving its own id', () => {
    const onMove = vi.fn()
    renderView([eventWithId(id)], { onEventMove: onMove })
    drag(screen.getByRole('button', { name: /planning/i }))
    expect(onMove).toHaveBeenCalledOnce()
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id }))
  })

  it('edits as an ordinary event, saving under its own id', async () => {
    const onEdit = vi.fn()
    renderView([eventWithId(id)], { onEventEdit: onEdit })
    await userEvent.click(screen.getByRole('button', { name: /planning/i }))
    await userEvent.click(screen.getByRole('button', { name: /^edit$/i }))
    await userEvent.clear(screen.getByLabelText('Title'))
    await userEvent.type(screen.getByLabelText('Title'), 'Renamed')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(onEdit).toHaveBeenCalledOnce()
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        id,
        title: 'Renamed',
        start: new Date(2026, 4, 4, 9).toISOString(),
      }),
    )
  })

  it('deletes as an ordinary event', async () => {
    const onDelete = vi.fn()
    const event = eventWithId(id)
    renderView([event], { onEventDelete: onDelete })
    await userEvent.click(screen.getByRole('button', { name: /planning/i }))
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }))
    expect(onDelete).toHaveBeenCalledWith(event)
  })

  it('resolves its own series instances back to its own id', () => {
    const onMove = vi.fn()
    renderView([{ ...eventWithId(id), recurrenceDays: ['Mon', 'Wed'] }], { onEventMove: onMove })
    const chips = screen.getAllByRole('button', { name: /planning/i })
    expect(chips).toHaveLength(2)
    // The Wednesday instance moves the series itself.
    drag(chips[1]!)
    expect(onMove).toHaveBeenCalledOnce()
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id }))
  })

  it('resolves its own continuation back to its own id and range', async () => {
    const onMove = vi.fn()
    renderView([{ ...eventWithId(id), start: '2026-05-04T20:00:00', end: '2026-05-05T09:00:00' }], {
      onEventMove: onMove,
      onEventEdit: vi.fn(),
    })
    const [first, continuation] = screen.getAllByRole('button', { name: /planning/i })
    // A continuation has no actions of its own: no drag, no edit.
    drag(continuation!)
    expect(onMove).not.toHaveBeenCalled()
    await userEvent.click(continuation!)
    expect(screen.queryByRole('button', { name: /^edit$/i })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    drag(first!)
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id }))
  })
})

describe('WeekCalendarView consumer id written in the generated form (#460)', () => {
  it('still opens a popover on a multi-day event whose id ends like a continuation', async () => {
    renderView(
      [
        {
          ...eventWithId('conf:overflow:2026-05-01'),
          start: '2026-05-04T20:00:00',
          end: '2026-05-07T08:00:00',
        },
      ],
      { hourStart: 0, hourCount: 24 },
    )
    const chips = screen.getAllByRole('button', { name: /planning/i })
    expect(chips).toHaveLength(4)
    await userEvent.click(chips[0]!)
    expect(screen.getByRole('dialog', { name: 'Planning' })).toBeInTheDocument()
  })
})

// A consumer id that ends exactly like a series instance's, on an event with no series of its own:
// no `team` event exists to resolve it to, so the view treats it as itself (#460 residual).
describe('WeekCalendarView consumer id ending like a series instance (#460)', () => {
  const id = 'team:recur:2026-05-04'

  it('drags as an ordinary event, moving its own id', () => {
    const onMove = vi.fn()
    renderView([eventWithId(id)], { onEventMove: onMove })
    drag(screen.getByRole('button', { name: /planning/i }))
    expect(onMove).toHaveBeenCalledOnce()
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id }))
  })

  it('shift-drags into a recurrence select of itself', () => {
    const onEdit = vi.fn()
    renderView([eventWithId(id)], { onEventEdit: onEdit })
    const chip = screen.getByRole('button', { name: /planning/i })
    expect(() =>
      fireEvent.pointerDown(chip, { pointerId: 1, clientX: 100, clientY: 100, shiftKey: true }),
    ).not.toThrow()
    expect(screen.getByText('Recur')).toBeInTheDocument()
  })

  it('edits under its own id on its own day', async () => {
    const onEdit = vi.fn()
    renderView([eventWithId(id)], { onEventEdit: onEdit })
    await userEvent.click(screen.getByRole('button', { name: /planning/i }))
    await userEvent.click(screen.getByRole('button', { name: /^edit$/i }))
    await userEvent.clear(screen.getByLabelText('Title'))
    await userEvent.type(screen.getByLabelText('Title'), 'Renamed')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        id,
        title: 'Renamed',
        start: new Date(2026, 4, 4, 9).toISOString(),
      }),
    )
  })

  it('deletes, gated, as itself', async () => {
    const onDelete = vi.fn()
    const confirm = vi.fn(() => true)
    const event = eventWithId(id)
    renderView([event], { onEventDelete: onDelete, confirmLockedChange: confirm })
    await userEvent.click(screen.getByRole('button', { name: /planning/i }))
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }))
    expect(onDelete).toHaveBeenCalledWith(event)
  })

  it('selects under its own id', async () => {
    const onSelect = vi.fn()
    renderView([eventWithId(id)], { onSelectedEventIdsChange: onSelect })
    fireEvent.click(screen.getByRole('button', { name: /planning/i }), { ctrlKey: true })
    expect(onSelect).toHaveBeenCalledWith([id])
  })
})

describe('WeekCalendarView consumer id ending like an instance of a one-off event (#460)', () => {
  const id = 'team:recur:2026-05-04'
  // A real `team` that is no series: `team:recur:<date>` cannot be one of its instances.
  const team: CalendarEvent = {
    id: 'team',
    title: 'Team',
    start: '2026-05-05T09:00:00',
    end: '2026-05-05T10:00:00',
  }

  it('drags, deletes and selects as itself beside a non-recurring base id', async () => {
    const onMove = vi.fn()
    const onDelete = vi.fn()
    const onSelect = vi.fn()
    renderView([team, eventWithId(id)], {
      onEventMove: onMove,
      onEventDelete: onDelete,
      onSelectedEventIdsChange: onSelect,
    })
    const chip = screen.getByRole('button', { name: /planning/i })
    fireEvent.click(chip, { ctrlKey: true })
    expect(onSelect).toHaveBeenLastCalledWith([id])
    drag(chip)
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id }))
    await userEvent.click(screen.getByRole('button', { name: /planning/i }))
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }))
    // The move above already took it to its new time in the uncontrolled view.
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id }))
  })

  it('still resolves to a recurring base: its own instance acts on the series', () => {
    const onSelect = vi.fn()
    renderView(
      [
        {
          ...team,
          start: '2026-05-04T09:00:00',
          end: '2026-05-04T10:00:00',
          recurrenceDays: ['Mon', 'Tue'],
        },
      ],
      {
        onSelectedEventIdsChange: onSelect,
      },
    )
    // Tuesday's chip is the generated instance `team:recur:2026-05-05`.
    const chips = screen.getAllByRole('button', { name: /team/i })
    fireEvent.click(chips[1]!, { ctrlKey: true })
    expect(onSelect).toHaveBeenLastCalledWith(['team'])
  })
})

// A consumer's own event whose id is written exactly in a generated piece's form is still its own
// event, whether or not an event sits under the stripped id, and whatever that event is: the view
// knows its own pieces by the objects it made, never by reading an id (#460 review).
interface GeneratedFormCase {
  readonly name: string
  readonly id: string
  readonly others: readonly CalendarEvent[]
}

const CONF: CalendarEvent = {
  id: 'conf',
  title: 'Conf',
  start: '2026-05-05T14:00:00',
  end: '2026-05-06T10:00:00',
}
const TEAM_SERIES: CalendarEvent = {
  id: 'team',
  title: 'Team',
  start: '2026-05-04T14:00:00',
  end: '2026-05-04T15:00:00',
  recurrenceDays: ['Mon', 'Tue'],
}

const GENERATED_FORM_CASES: readonly GeneratedFormCase[] = [
  { name: 'continuation form, no base', id: 'conf:overflow:2026-05-01', others: [] },
  {
    name: 'continuation form, beside a one-off base',
    id: 'conf:overflow:2026-05-01',
    others: [CONF],
  },
  {
    name: 'continuation form, beside a series base',
    id: 'team:overflow:2026-05-01',
    others: [TEAM_SERIES],
  },
  { name: 'instance form, no base', id: 'team:recur:2026-05-04', others: [] },
  {
    name: 'instance form, beside a series base',
    id: 'team:recur:2026-05-04',
    others: [TEAM_SERIES],
  },
]

describe.each(GENERATED_FORM_CASES)(
  'WeekCalendarView consumer id in a generated form: $name (#460)',
  ({ id, others }) => {
    function chip(): HTMLElement {
      return screen.getByRole('button', { name: /planning/i })
    }

    it('moves under its own id', () => {
      const onMove = vi.fn()
      renderView([...others, eventWithId(id)], { onEventMove: onMove })
      drag(chip())
      expect(onMove).toHaveBeenCalledOnce()
      expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id }))
    })

    it('opens its own popover slot', async () => {
      renderView([...others, eventWithId(id)], {
        renderEventPopover: (event) => <span>custom popover for {event.id}</span>,
      })
      await userEvent.click(chip())
      expect(screen.getByText(`custom popover for ${id}`)).toBeInTheDocument()
    })

    it('deletes itself', async () => {
      const onDelete = vi.fn()
      const event = eventWithId(id)
      renderView([...others, event], { onEventDelete: onDelete })
      await userEvent.click(chip())
      await userEvent.click(screen.getByRole('button', { name: /^delete$/i }))
      expect(onDelete).toHaveBeenCalledOnce()
      expect(onDelete).toHaveBeenCalledWith(event)
    })

    it('selects itself on Ctrl+click', () => {
      const onSelect = vi.fn()
      renderView([...others, eventWithId(id)], { onSelectedEventIdsChange: onSelect })
      fireEvent.click(chip(), { ctrlKey: true })
      expect(onSelect).toHaveBeenLastCalledWith([id])
    })
  },
)
