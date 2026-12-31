import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import {
  EventCreateForm,
  type EventCreateSubmitPayload,
  type CreateActivityOption,
} from './event-create-form'

const DAYS = [
  new Date('2026-05-03T00:00:00'), // Sun
  new Date('2026-05-04T00:00:00'), // Mon
  new Date('2026-05-05T00:00:00'), // Tue
  new Date('2026-05-06T00:00:00'), // Wed
  new Date('2026-05-07T00:00:00'), // Thu
  new Date('2026-05-08T00:00:00'), // Fri
  new Date('2026-05-09T00:00:00'), // Sat
]

const baseProps = {
  startSlot: 36, // 9:00
  endSlot: 40, // 10:00
  date: '2026-05-04',
  dayCount: 1,
  days: DAYS,
  startDayIdx: 1,
  currentDayIdx: 1,
  onSubmit: vi.fn(),
  onCancel: vi.fn(),
}

const ACTIVITY_OPTIONS: readonly CreateActivityOption[] = [
  { id: 'act-1', label: 'Deep work', color: 'blue', defaultDurationMin: 90 },
  { id: 'act-2', label: 'Reading' },
]

describe('EventCreateForm', () => {
  it('renders title input with autofocus', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getByLabelText('Event title')).toBeInTheDocument()
  })

  it('title input is autofocused', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getByLabelText('Event title')).toHaveFocus()
  })

  it('renders color picker group', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getByRole('group', { name: 'Color' })).toBeInTheDocument()
  })

  it('draws the swatch ring gap in the popover colour, not the default white', () => {
    render(<EventCreateForm {...baseProps} />)
    for (const swatch of screen.getAllByRole('button', { name: /^Color: / })) {
      expect(swatch).toHaveClass('ring-offset-surface')
    }
  })

  it('renders location input', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getByLabelText('Location')).toBeInTheDocument()
  })

  it('renders description textarea', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getByLabelText('Description')).toBeInTheDocument()
  })

  it('renders start and end time inputs pre-filled from slots', () => {
    render(<EventCreateForm {...baseProps} />)
    expect((screen.getByRole('spinbutton', { name: 'Start hour' }) as HTMLInputElement).value).toBe(
      '9',
    )
    expect(
      (screen.getByRole('spinbutton', { name: 'Start minute' }) as HTMLInputElement).value,
    ).toBe('00')
    expect((screen.getByRole('spinbutton', { name: 'End hour' }) as HTMLInputElement).value).toBe(
      '10',
    )
    expect((screen.getByRole('spinbutton', { name: 'End minute' }) as HTMLInputElement).value).toBe(
      '00',
    )
  })

  it('renders all day checkbox', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getByRole('checkbox', { name: /all day/i })).toBeInTheDocument()
  })

  it('hides time inputs when all day is checked', async () => {
    render(<EventCreateForm {...baseProps} />)
    await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
    expect(screen.queryByLabelText('Start')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('End')).not.toBeInTheDocument()
  })

  it('renders no Repeat select (recurrence UI removed)', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.queryByRole('combobox', { name: 'Repeat' })).not.toBeInTheDocument()
  })

  it('renders no recurrence days group (recurrence UI removed)', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.queryByRole('group', { name: 'Recurrence days' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Day: Mon' })).not.toBeInTheDocument()
  })

  it('renders no repeat count input (recurrence UI removed)', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.queryByLabelText('Repeat count')).not.toBeInTheDocument()
  })

  it('renders Create and Cancel buttons', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('does not show day count preview when dayCount is 1', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.queryByText(/creates \d events/i)).not.toBeInTheDocument()
  })

  it('shows day count preview when dayCount > 1', () => {
    render(<EventCreateForm {...baseProps} dayCount={3} startDayIdx={1} currentDayIdx={3} />)
    expect(screen.getByText(/creates 3 events/i)).toBeInTheDocument()
  })

  it('submit calls onSubmit with title and correct start/end', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'My event')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit).toHaveBeenCalledOnce()
    const arg = onSubmit.mock.calls[0][0]
    expect(arg.title).toBe('My event')
    expect(arg.start).toBe('2026-05-04T09:00:00')
    expect(arg.end).toBe('2026-05-04T10:00:00')
  })

  it('submit payload carries no recurrence keys', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'My event')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    const serialized = JSON.stringify(onSubmit.mock.calls[0][0])
    expect(serialized).not.toContain('recurrenceDays')
    expect(serialized).not.toContain('recurrenceFrequency')
    expect(serialized).not.toContain('recurrenceCount')
    expect(serialized).not.toContain('seriesDays')
  })

  it('cancel calls onCancel', async () => {
    const onCancel = vi.fn()
    render(<EventCreateForm {...baseProps} onCancel={onCancel} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('submit includes location when filled', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    await userEvent.type(screen.getByLabelText('Location'), 'Room A')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].location).toBe('Room A')
  })

  it('submit omits location when empty', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].location).toBeUndefined()
  })

  it('color pill selection updates on click', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.click(screen.getByRole('button', { name: 'Color: blue' }))
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].color).toBe('blue')
  })

  it('submit includes description when filled', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    await userEvent.type(screen.getByLabelText('Description'), 'My description')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].description).toBe('My description')
  })

  it('submit omits description when empty', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].description).toBeUndefined()
  })

  it('submit includes allDay when checkbox is checked', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].allDay).toBe(true)
  })

  it('changing start time input updates the submitted start value', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    const startHour = screen.getByRole('spinbutton', { name: 'Start hour' })
    const startMin = screen.getByRole('spinbutton', { name: 'Start minute' })
    fireEvent.change(startHour, { target: { value: '10' } })
    fireEvent.blur(startHour)
    fireEvent.change(startMin, { target: { value: '30' } })
    fireEvent.blur(startMin)
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].start).toContain('10:30')
  })

  it('changing end time input updates the submitted end value', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Test')
    const endHour = screen.getByRole('spinbutton', { name: 'End hour' })
    const endMin = screen.getByRole('spinbutton', { name: 'End minute' })
    fireEvent.change(endHour, { target: { value: '11' } })
    fireEvent.blur(endHour)
    fireEvent.change(endMin, { target: { value: '0' } })
    fireEvent.blur(endMin)
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].end).toContain('11:00')
  })

  it('overnight: end < start sets end date to next day', async () => {
    const onSubmit = vi.fn()
    // baseProps: date='2026-05-04', startSlot=36 (09:00), endSlot=40 (10:00)
    // Manually set end to 01:00 which is < start 09:00 → next day
    render(<EventCreateForm {...baseProps} startSlot={92} endSlot={4} onSubmit={onSubmit} />)
    // startSlot=92 → 23:00, endSlot=4 → 01:00
    await userEvent.type(screen.getByLabelText('Event title'), 'Night shift')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    const arg = onSubmit.mock.calls[0][0]
    expect(arg.start).toBe('2026-05-04T23:00:00')
    expect(arg.end).toBe('2026-05-05T01:00:00')
  })

  it('all-day whole-day range emits an exclusive end at the next local midnight', async () => {
    const onSubmit = vi.fn()
    // Same start and end slot (09:00-09:00) would be an empty range if the times were used as-is.
    render(<EventCreateForm {...baseProps} startSlot={36} endSlot={36} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Holiday')
    await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    const arg = onSubmit.mock.calls[0][0]
    expect(arg.allDay).toBe(true)
    expect(arg.start).toBe('2026-05-04T00:00:00')
    expect(arg.end).toBe('2026-05-05T00:00:00')
  })

  it('all-day full-column drag stays a single day', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} startSlot={0} endSlot={96} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Holiday')
    await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    const arg = onSubmit.mock.calls[0][0]
    expect(arg.start).toBe('2026-05-04T00:00:00')
    expect(arg.end).toBe('2026-05-05T00:00:00')
  })

  it('all-day overnight range covers both days: end is the midnight after the last day', async () => {
    const onSubmit = vi.fn()
    // 23:00 -> 01:00 reaches into the next day.
    render(<EventCreateForm {...baseProps} startSlot={92} endSlot={4} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Trip')
    await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    const arg = onSubmit.mock.calls[0][0]
    expect(arg.start).toBe('2026-05-04T00:00:00')
    expect(arg.end).toBe('2026-05-06T00:00:00')
    expect(new Date(arg.end).getTime()).toBeGreaterThan(new Date(arg.start).getTime())
  })

  it('all-day end rolls over a month boundary', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        date="2026-05-31"
        startSlot={92}
        endSlot={4}
        onSubmit={onSubmit}
      />,
    )
    await userEvent.type(screen.getByLabelText('Event title'), 'Trip')
    await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].end).toBe('2026-06-02T00:00:00')
  })

  it('overnight: shows +1 day label when end < start', () => {
    // startSlot=92 (23:00), endSlot=4 (01:00) — end < start
    render(<EventCreateForm {...baseProps} startSlot={92} endSlot={4} />)
    expect(screen.getByText('+1 day')).toBeInTheDocument()
  })

  it('no +1 day label when end > start', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.queryByText('+1 day')).not.toBeInTheDocument()
  })

  it('shows AM/PM toggle by default', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.getAllByRole('button', { name: 'AM' }).length).toBeGreaterThan(0)
  })

  it('hides AM/PM toggle on both time inputs when use24h is set', () => {
    render(<EventCreateForm {...baseProps} use24h />)
    expect(screen.queryAllByRole('button', { name: 'AM' })).toHaveLength(0)
    expect(screen.queryAllByRole('button', { name: 'PM' })).toHaveLength(0)
  })

  it('a typed onSubmit handler receives the explicit EventCreateSubmitPayload shape (compile-time proof)', async () => {
    const received: string[] = []
    const onSubmit = (draft: EventCreateSubmitPayload): void => {
      received.push(draft.title)
    }
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Typed')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(received).toEqual(['Typed'])
  })
})

/**
 * Radix `Select` also renders a visually-hidden native `<select>` with matching
 * `<option>` text for form-autofill support, which collides with `getByText`
 * queries against the visible listbox item. Scope selection to the open
 * `listbox` (the native fallback does not carry that role) to disambiguate.
 */
async function selectActivityOption(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
): Promise<void> {
  await user.click(screen.getByRole('combobox', { name: 'Activity' }))
  const listbox = await screen.findByRole('listbox')
  await waitFor(() => within(listbox).getByText(label))
  await user.click(within(listbox).getByText(label))
}

describe('EventCreateForm: the end follows the start', () => {
  async function submitted(onSubmit: ReturnType<typeof vi.fn>): Promise<EventCreateSubmitPayload> {
    await userEvent.type(screen.getByLabelText('Event title'), 'X')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    return onSubmit.mock.calls[0][0] as EventCreateSubmitPayload
  }

  function setPart(part: string, value: string): void {
    fireEvent.change(screen.getByLabelText(part), { target: { value } })
    fireEvent.blur(screen.getByLabelText(part))
  }

  it.each([
    // [case, startSlot, endSlot, new start hour, expected start, expected end]
    ['later, past the old end', 36, 40, '13', '2026-05-04T13:00:00', '2026-05-04T14:00:00'],
    ['earlier', 36, 40, '07', '2026-05-04T07:00:00', '2026-05-04T08:00:00'],
    ['later, across midnight', 36, 44, '23', '2026-05-04T23:00:00', '2026-05-05T01:00:00'],
    ['off the bottom of the day', 88, 96, '20', '2026-05-04T20:00:00', '2026-05-04T22:00:00'],
    ['onto the bottom of the day', 80, 88, '22', '2026-05-04T22:00:00', '2026-05-05T00:00:00'],
    ['of a whole-day range', 0, 96, '05', '2026-05-04T05:00:00', '2026-05-05T05:00:00'],
  ])(
    'moving the start %s keeps the length',
    async (_name, startSlot, endSlot, hour, start, end) => {
      const onSubmit = vi.fn()
      render(
        <EventCreateForm
          {...baseProps}
          startSlot={startSlot}
          endSlot={endSlot}
          use24h
          onSubmit={onSubmit}
        />,
      )
      setPart('Start hour', hour)
      expect(await submitted(onSubmit)).toMatchObject({ start, end })
    },
  )

  it('a night event keeps its length when its start changes', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm {...baseProps} startSlot={92} endSlot={92} use24h onSubmit={onSubmit} />,
    )
    setPart('End hour', '07') // 23:00 to 07:00 next day
    setPart('Start hour', '22')
    expect(await submitted(onSubmit)).toMatchObject({
      start: '2026-05-04T22:00:00',
      end: '2026-05-05T06:00:00',
    })
  })

  it('the end stays put while the start is half typed, then moves once', async () => {
    render(<EventCreateForm {...baseProps} use24h />)
    const hour = screen.getByLabelText('Start hour')
    await userEvent.clear(hour)
    expect(screen.getByLabelText('End hour')).toHaveValue('10')
    await userEvent.type(hour, '1')
    expect(screen.getByLabelText('End hour')).toHaveValue('10')
    await userEvent.type(hour, '4')
    await userEvent.tab()
    expect(screen.getByLabelText('End hour')).toHaveValue('15')
    expect(screen.queryByText('+1 day')).not.toBeInTheDocument()
  })

  it('leaving the start empty changes neither time', async () => {
    render(<EventCreateForm {...baseProps} use24h />)
    await userEvent.clear(screen.getByLabelText('Start hour'))
    await userEvent.tab()
    expect(screen.getByLabelText('Start hour')).toHaveValue('09')
    expect(screen.getByLabelText('End hour')).toHaveValue('10')
  })

  it('changing the end alone sets the length and leaves the start', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} use24h onSubmit={onSubmit} />)
    setPart('End hour', '12')
    setPart('Start hour', '10') // the new 3 hours, not the drawn 1
    expect(await submitted(onSubmit)).toMatchObject({
      start: '2026-05-04T10:00:00',
      end: '2026-05-04T13:00:00',
    })
  })

  it('moving the start of an event that ends at midnight keeps all-day to one day', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm {...baseProps} startSlot={80} endSlot={88} use24h onSubmit={onSubmit} />,
    )
    setPart('Start hour', '22') // 22:00 to the bottom of the day
    await userEvent.click(screen.getByLabelText('All day'))
    expect(await submitted(onSubmit)).toMatchObject({
      start: '2026-05-04T00:00:00',
      end: '2026-05-05T00:00:00',
    })
  })
})

describe('EventCreateForm activity picker', () => {
  it('renders no activity picker when createActivityOptions is not provided', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.queryByRole('combobox', { name: 'Activity' })).not.toBeInTheDocument()
  })

  it('renders the activity picker when createActivityOptions is provided', () => {
    render(<EventCreateForm {...baseProps} createActivityOptions={ACTIVITY_OPTIONS} />)
    expect(screen.getByRole('combobox', { name: 'Activity' })).toBeInTheDocument()
  })

  it('does not render "New activity…" entry when onCreateActivityRequest is not provided', async () => {
    const user = userEvent.setup()
    render(<EventCreateForm {...baseProps} createActivityOptions={ACTIVITY_OPTIONS} />)
    await user.click(screen.getByRole('combobox', { name: 'Activity' }))
    const listbox = await screen.findByRole('listbox')
    expect(within(listbox).getByText('No activity')).toBeInTheDocument()
    expect(within(listbox).getByText('Deep work')).toBeInTheDocument()
    expect(within(listbox).queryByText('New activity…')).not.toBeInTheDocument()
  })

  it('renders "New activity…" entry when onCreateActivityRequest is provided', async () => {
    const user = userEvent.setup()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        onCreateActivityRequest={vi.fn()}
      />,
    )
    await user.click(screen.getByRole('combobox', { name: 'Activity' }))
    const listbox = await screen.findByRole('listbox')
    expect(within(listbox).getByText('New activity…')).toBeInTheDocument()
  })

  it('selecting an activity seeds title and color', async () => {
    const user = userEvent.setup()
    render(<EventCreateForm {...baseProps} createActivityOptions={ACTIVITY_OPTIONS} />)
    await selectActivityOption(user, 'Deep work')
    await waitFor(() => {
      expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Deep work')
    })
    expect(screen.getByRole('button', { name: 'Color: blue' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('user-edited title survives re-render after seed (seed happens only on selection change)', async () => {
    const user = userEvent.setup()
    render(<EventCreateForm {...baseProps} createActivityOptions={ACTIVITY_OPTIONS} />)
    await selectActivityOption(user, 'Deep work')
    await waitFor(() => {
      expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Deep work')
    })
    const titleInput = screen.getByLabelText('Event title') as HTMLInputElement
    await user.clear(titleInput)
    await user.type(titleInput, 'My custom title')
    // Force a re-render by toggling all-day and back — seed must not re-fire.
    await user.click(screen.getByRole('checkbox', { name: /all day/i }))
    await user.click(screen.getByRole('checkbox', { name: /all day/i }))
    expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('My custom title')
  })

  it('re-selecting a different activity re-seeds title and color', async () => {
    const user = userEvent.setup()
    render(<EventCreateForm {...baseProps} createActivityOptions={ACTIVITY_OPTIONS} />)
    await selectActivityOption(user, 'Deep work')
    await waitFor(() => {
      expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Deep work')
    })
    const titleInput = screen.getByLabelText('Event title') as HTMLInputElement
    await user.clear(titleInput)
    await user.type(titleInput, 'Edited')
    await selectActivityOption(user, 'Reading')
    await waitFor(() => {
      expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Reading')
    })
  })

  it('shows a snap button for the selected activity default duration and recomputes end time', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        onSubmit={onSubmit}
      />,
    )
    expect(screen.queryByRole('button', { name: /use \d+ min/i })).not.toBeInTheDocument()
    await selectActivityOption(user, 'Deep work')
    const snapButton = await screen.findByRole('button', { name: 'Use 90 min' })
    await user.click(snapButton)
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].start).toBe('2026-05-04T09:00:00')
    expect(onSubmit.mock.calls[0][0].end).toBe('2026-05-04T10:30:00')
  })

  it('no snap button when selected activity has no defaultDurationMin', async () => {
    const user = userEvent.setup()
    render(<EventCreateForm {...baseProps} createActivityOptions={ACTIVITY_OPTIONS} />)
    await selectActivityOption(user, 'Reading')
    await waitFor(() => {
      expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Reading')
    })
    expect(screen.queryByRole('button', { name: /use \d+ min/i })).not.toBeInTheDocument()
  })

  it('selecting "New activity…" fires onCreateActivityRequest with the drawn slot ISO bounds', async () => {
    const user = userEvent.setup()
    const onCreateActivityRequest = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        onCreateActivityRequest={onCreateActivityRequest}
      />,
    )
    await selectActivityOption(user, 'New activity…')
    expect(onCreateActivityRequest).toHaveBeenCalledOnce()
    expect(onCreateActivityRequest).toHaveBeenCalledWith({
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T10:00:00',
    })
  })

  it('"New activity…" with All day ticked still passes the drawn slot timed bounds', async () => {
    const user = userEvent.setup()
    const onCreateActivityRequest = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        startSlot={92}
        endSlot={4}
        createActivityOptions={ACTIVITY_OPTIONS}
        onCreateActivityRequest={onCreateActivityRequest}
      />,
    )
    await user.click(screen.getByRole('checkbox', { name: /all day/i }))
    await selectActivityOption(user, 'New activity…')
    expect(onCreateActivityRequest).toHaveBeenCalledWith({
      start: '2026-05-04T23:00:00',
      end: '2026-05-05T01:00:00',
    })
  })

  it('submit payload carries activityId: null when "No activity" is selected (picker rendered)', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        onSubmit={onSubmit}
      />,
    )
    await userEvent.type(screen.getByLabelText('Event title'), 'Plain event')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].activityId).toBeNull()
  })

  it('submit payload carries the selected activityId', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        onSubmit={onSubmit}
      />,
    )
    await selectActivityOption(user, 'Reading')
    await waitFor(() => {
      expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Reading')
    })
    await user.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].activityId).toBe('act-2')
  })

  it('submit payload omits activityId entirely when the picker is not rendered', async () => {
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} />)
    await userEvent.type(screen.getByLabelText('Event title'), 'Plain event')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect('activityId' in onSubmit.mock.calls[0][0]).toBe(false)
  })
})

describe('EventCreateForm initial seeding (controlled createRequest reopen)', () => {
  it('initialActivityId preselects the activity and submit carries it', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        initialActivityId="act-1"
        onSubmit={onSubmit}
      />,
    )
    // Picker shows the preselected option's label.
    expect(screen.getByRole('combobox', { name: 'Activity' })).toHaveTextContent('Deep work')
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].activityId).toBe('act-1')
  })

  it('seeds title and color from the matching option when initialActivityId is provided', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        initialActivityId="act-1"
        onSubmit={onSubmit}
      />,
    )
    expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Deep work')
    expect(screen.getByRole('button', { name: 'Color: blue' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].color).toBe('blue')
  })

  it('initialDraft overrides win over option seeding', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        initialActivityId="act-1"
        initialDraft={{
          title: 'Custom title',
          color: 'red',
          location: 'Home office',
          description: 'Duplicated',
        }}
        onSubmit={onSubmit}
      />,
    )
    expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('Custom title')
    expect(screen.getByRole('button', { name: 'Color: red' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    const arg = onSubmit.mock.calls[0][0]
    expect(arg.title).toBe('Custom title')
    expect(arg.color).toBe('red')
    expect(arg.location).toBe('Home office')
    expect(arg.description).toBe('Duplicated')
    expect(arg.activityId).toBe('act-1')
  })

  it('initialDraft seeds fields without an activity (activityId null)', async () => {
    const onSubmit = vi.fn()
    render(
      <EventCreateForm
        {...baseProps}
        createActivityOptions={ACTIVITY_OPTIONS}
        initialDraft={{ title: 'No-activity draft' }}
        onSubmit={onSubmit}
      />,
    )
    expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe(
      'No-activity draft',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(onSubmit.mock.calls[0][0].activityId).toBeNull()
  })

  it('no seeding props leaves title empty and "No activity" selected (regression)', () => {
    render(<EventCreateForm {...baseProps} createActivityOptions={ACTIVITY_OPTIONS} />)
    expect((screen.getByLabelText('Event title') as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('combobox', { name: 'Activity' })).toHaveTextContent('No activity')
  })
})

describe('EventCreateForm more options', () => {
  it('has no button without onMoreOptions', () => {
    render(<EventCreateForm {...baseProps} />)
    expect(screen.queryByRole('button', { name: 'More options' })).not.toBeInTheDocument()
  })

  it('hands over the draft without submitting, even with an empty title', async () => {
    const onMoreOptions = vi.fn()
    const onSubmit = vi.fn()
    render(<EventCreateForm {...baseProps} onSubmit={onSubmit} onMoreOptions={onMoreOptions} />)
    await userEvent.click(screen.getByRole('button', { name: 'More options' }))
    expect(onMoreOptions).toHaveBeenCalledWith({
      title: '',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T10:00:00',
    })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('hands over an all-day draft as whole days and takes another label', async () => {
    const onMoreOptions = vi.fn()
    render(
      <EventCreateForm {...baseProps} onMoreOptions={onMoreOptions} moreOptionsLabel="Details" />,
    )
    await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Details' }))
    expect(onMoreOptions).toHaveBeenCalledWith(
      expect.objectContaining({
        allDay: true,
        start: '2026-05-04T00:00:00',
        end: '2026-05-05T00:00:00',
      }),
    )
  })
})
