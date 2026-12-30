import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CalendarEventChip } from './calendar-event-chip'
import { ChipDrawnMinutesContext } from './drawn-minutes'
import type { CalendarEvent, CalendarEventColor } from './calendar-event-chip'
import type {
  CalendarEvent as BarrelCalendarEvent,
  CalendarEventChipProps as BarrelCalendarEventChipProps,
} from '@/index'

const event: CalendarEvent = {
  id: '1',
  title: 'Team standup',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T09:30:00',
}

const style: React.CSSProperties = {
  position: 'absolute',
  top: '10%',
  height: '10%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}

/** Hidden at rest, still keyboard-reachable; shown on chip hover / focus-within or own focus. */
const REVEAL_CLASSES = [
  'opacity-0',
  'pointer-events-none',
  'group-hover:opacity-100',
  'group-hover:pointer-events-auto',
  'group-focus-within:opacity-100',
  'group-focus-within:pointer-events-auto',
  'focus-visible:opacity-100',
  'focus-visible:pointer-events-auto',
]

describe('CalendarEventChip', () => {
  it('renders chip with event title', () => {
    render(<CalendarEventChip event={event} style={style} />)
    expect(screen.getByText('Team standup')).toBeInTheDocument()
  })

  it('trigger name comes from content: no aria-label, starts with title, includes time range', () => {
    render(<CalendarEventChip event={event} style={style} />)
    const btn = screen.getByRole('button', { name: 'Team standup , 9:00–9:30 AM , Monday, May 4' })
    expect(btn).not.toHaveAttribute('aria-label')
  })

  it('short chip (no visible time) still exposes the time range, sr-only and after visible text', () => {
    render(<CalendarEventChip event={event} style={{ ...style, height: '3%' }} />)
    const btn = screen.getByRole('button', { name: 'Team standup , 9:00–9:30 AM , Monday, May 4' })
    expect(btn).not.toHaveAttribute('aria-label')
    const srRange = Array.from(btn.querySelectorAll('.sr-only')).find((el) =>
      /9:00–9:30 AM/.test(el.textContent ?? ''),
    )
    expect(srRange).toBeTruthy()
    // sr-only range comes after the visible title in document order
    const title = screen.getByText('Team standup')
    expect(
      title.compareDocumentPosition(srRange as Element) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })

  it('expanded chip shows the full time range visibly and in the name', () => {
    render(<CalendarEventChip event={event} style={style} expanded />)
    expect(screen.getByText('9:00–9:30 AM', { selector: ':not(.sr-only)' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Team standup 9:00–9:30 AM , Monday, May 4' }),
    ).not.toHaveAttribute('aria-label')
  })

  it('chip with location keeps the time range after the visible location in its name', () => {
    render(
      <CalendarEventChip
        event={{ ...event, location: 'Room 5' }}
        style={{ ...style, height: '12%' }}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Team standup Room 5 , 9:00–9:30 AM , Monday, May 4' }),
    ).toBeInTheDocument()
  })

  it('a drawn subtitle is one line under the title and part of the name', () => {
    render(
      <CalendarEventChip
        event={{ ...event, subtitle: '5 exercises, 45 min', location: 'Room 5' }}
        style={{ ...style, height: '12%' }}
      />,
    )
    expect(screen.getByText('5 exercises, 45 min')).toHaveClass('truncate')
    expect(
      screen.getByRole('button', {
        name: 'Team standup 5 exercises, 45 min Room 5 , 9:00–9:30 AM , Monday, May 4',
      }),
    ).toBeInTheDocument()
  })

  it('a chip with no room for the subtitle leaves it to the popover', async () => {
    render(
      <CalendarEventChip
        event={{ ...event, subtitle: '5 exercises, 45 min' }}
        style={{ ...style, height: '4%' }}
      />,
    )
    expect(screen.queryByText('5 exercises, 45 min')).not.toBeInTheDocument()
    await userEvent.click(
      screen.getByRole('button', { name: 'Team standup , 9:00–9:30 AM , Monday, May 4' }),
    )
    expect(screen.getByRole('dialog')).toHaveTextContent('5 exercises, 45 min')
  })

  it('a blank subtitle draws no line', () => {
    const { container } = render(
      <CalendarEventChip
        event={{ ...event, subtitle: '  ' }}
        style={{ ...style, height: '12%' }}
      />,
    )
    const withBlank = container.innerHTML
    const plain = render(<CalendarEventChip event={event} style={{ ...style, height: '12%' }} />)
    expect(withBlank.replace(/radix-[^"]*/g, '')).toBe(
      plain.container.innerHTML.replace(/radix-[^"]*/g, ''),
    )
  })

  it('popover opens on click and shows time range', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
  })

  it('popover dialog is named by the event title', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
  })

  it.each(['', ' '])(
    'falls back to "Event" for the dialog and trigger names when the title is %j',
    async (title) => {
      render(<CalendarEventChip event={{ ...event, title }} style={style} />)
      const trigger = screen.getByRole('button', { name: /^Event/ })
      await userEvent.click(trigger)
      expect(screen.getByRole('dialog', { name: 'Event' })).toBeInTheDocument()
    },
  )

  it('popover content is capped to available height and scrolls', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    const popover = screen.getByRole('dialog')
    expect(popover.className).toContain('max-h-[var(--radix-popover-content-available-height)]')
    expect(popover.className).toContain('overflow-y-auto')
  })

  it('popover shows title in semibold', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    const titles = screen.getAllByText('Team standup')
    expect(titles.length).toBeGreaterThanOrEqual(2)
  })

  it('description rendered when present', async () => {
    const withDesc = { ...event, description: 'Daily sync' }
    render(<CalendarEventChip event={withDesc} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByText('Daily sync')).toBeInTheDocument()
  })

  it('description omitted when absent', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.queryByText('Daily sync')).not.toBeInTheDocument()
  })

  it('location rendered in popover when present', async () => {
    const withLoc = { ...event, location: 'Zoom' }
    render(<CalendarEventChip event={withLoc} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByText('Zoom')).toBeInTheDocument()
  })

  it('draws the popover icons with Lucide at their old sizes, hidden from assistive tech (#649)', async () => {
    const full = { ...event, location: 'Zoom', description: 'Daily sync' }
    render(<CalendarEventChip event={full} style={style} onToggleComplete={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    const popover = within(screen.getByRole('dialog'))
    const iconBeside = (text: string): Element | null | undefined =>
      popover.getByText(text).parentElement?.querySelector('svg')
    const complete = popover.getByRole('button', { name: 'Mark complete' }).querySelector('svg')
    const rows: readonly [Element | null | undefined, string][] = [
      [iconBeside('Zoom'), 'lucide-map-pin'],
      [iconBeside('Daily sync'), 'lucide-text-align-end'],
      [screen.getByRole('dialog').querySelector('svg'), 'lucide-clock'],
    ]
    for (const [icon, name] of rows) {
      expect(icon).toHaveClass(name, 'mt-0.5', 'h-3', 'w-3', 'shrink-0')
      expect(icon).toHaveAttribute('aria-hidden', 'true')
    }
    expect(complete).toHaveClass('lucide-check', 'h-3.5', 'w-3.5', 'shrink-0')
    expect(complete).toHaveAttribute('aria-hidden', 'true')
  })

  it('location omitted from popover when absent', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.queryByText('Zoom')).not.toBeInTheDocument()
  })

  it('shows location on chip when height > 10% and location present', () => {
    const tallStyle = { ...style, height: '12%' }
    const withLoc = { ...event, location: 'Building A' }
    render(<CalendarEventChip event={withLoc} style={tallStyle} />)
    expect(screen.getByText('Building A')).toBeInTheDocument()
  })

  it('hides location on chip when height <= 10%', () => {
    const medStyle = { ...style, height: '8%' }
    const withLoc = { ...event, location: 'Building A' }
    render(<CalendarEventChip event={withLoc} style={medStyle} />)
    expect(screen.queryByText('Building A')).not.toBeInTheDocument()
  })

  it('edit button rendered when onEdit provided', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  })

  it('edit button absent when onEdit not provided', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })

  it('clicking edit button opens inline edit form', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument()
    expect(screen.queryByText('9:00–9:30 AM')).not.toBeInTheDocument()
  })

  it('saving inline edit calls onEdit with updated event', async () => {
    const onEdit = vi.fn()
    render(<CalendarEventChip event={event} style={style} onEdit={onEdit} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const titleInput = screen.getByRole('textbox', { name: /title/i })
    await userEvent.clear(titleInput)
    await userEvent.type(titleInput, 'Updated standup')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ title: 'Updated standup' }))
  })

  it('canceling edit form returns to view mode', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.click(screen.getByRole('button', { name: /cancel/i }))
    expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument()
  })

  it('edit form has color swatch buttons for all 15 colors', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const swatches = screen.getAllByRole('button', { name: /^color:/i })
    expect(swatches).toHaveLength(15)
  })

  it('selecting a color swatch marks it as pressed', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const blueBtn = screen.getByRole('button', { name: /color: blue/i })
    await userEvent.click(blueBtn)
    expect(blueBtn).toHaveAttribute('aria-pressed', 'true')
  })

  it('closing popover resets edit state', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument()
    expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
  })

  it('edit form allows changing location and description', async () => {
    const onEdit = vi.fn()
    render(<CalendarEventChip event={event} style={style} onEdit={onEdit} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.type(screen.getByRole('textbox', { name: /location/i }), 'Zoom')
    await userEvent.type(screen.getByRole('textbox', { name: /description/i }), 'Daily sync')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({ location: 'Zoom', description: 'Daily sync' }),
    )
  })

  it('edit form allows changing start and end time', async () => {
    const onEdit = vi.fn()
    render(<CalendarEventChip event={event} style={style} onEdit={onEdit} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const startH = screen.getByRole('spinbutton', { name: 'Start hour' })
    const startM = screen.getByRole('spinbutton', { name: 'Start minute' })
    const endH = screen.getByRole('spinbutton', { name: 'End hour' })
    const endM = screen.getByRole('spinbutton', { name: 'End minute' })
    fireEvent.change(startH, { target: { value: '10' } })
    fireEvent.blur(startH)
    fireEvent.change(startM, { target: { value: '0' } })
    fireEvent.blur(startM)
    fireEvent.change(endH, { target: { value: '11' } })
    fireEvent.blur(endH)
    fireEvent.change(endM, { target: { value: '0' } })
    fireEvent.blur(endM)
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    const saved = onEdit.mock.calls[0][0]
    // Behavior-flipped (was a literal zoneless-string match): handleSave now emits real
    // instants via toISOString(), so the saved string always carries milliseconds + "Z" —
    // the correctness check is that the LOCAL wall-clock the user typed round-trips, not
    // that the raw string equals a hand-built zoneless template.
    expect(new Date(saved.start).getHours()).toBe(10)
    expect(new Date(saved.start).getMinutes()).toBe(0)
    expect(new Date(saved.end).getHours()).toBe(11)
    expect(new Date(saved.end).getMinutes()).toBe(0)
    expect(new Date(saved.start).getDate()).toBe(new Date(event.start).getDate())
    expect(new Date(saved.end).getDate()).toBe(new Date(event.start).getDate())
  })

  it('overnight edit: end < start advances end to next day', async () => {
    const onEdit = vi.fn()
    const overnightEvent = {
      ...event,
      start: '2026-05-04T23:00:00',
      end: '2026-05-04T23:30:00',
    }
    render(<CalendarEventChip event={overnightEvent} style={style} onEdit={onEdit} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    // Set end to 01:00 (< start 23:00) → should go to next day
    fireEvent.change(screen.getByRole('spinbutton', { name: 'End hour' }), {
      target: { value: '1' },
    })
    fireEvent.blur(screen.getByRole('spinbutton', { name: 'End hour' }))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    const saved = onEdit.mock.calls[0][0]
    // Behavior-flipped (was `saved.start.substring(0, 10)` / `saved.end.substring(0, 10)`):
    // those substrings read the ISO's UTC calendar date. handleSave now emits real instants
    // via toISOString(), so a UTC-date substring on a local-midnight-crossing edit is no
    // longer the correct assertion — the invariant is the LOCAL calendar date, checked via
    // Date getters, which is exactly what a zoneless input's substring used to coincide with.
    expect(new Date(saved.start).getDate()).toBe(4)
    expect(new Date(saved.end).getDate()).toBe(5)
  })

  it('overnight edit: shows +1 day label when end < start', async () => {
    const overnightEvent = {
      ...event,
      start: '2026-05-04T23:00:00',
      end: '2026-05-05T01:00:00',
    }
    render(<CalendarEventChip event={overnightEvent} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByText('+1 day')).toBeInTheDocument()
  })

  describe('UTC/local wall-clock invariant (offset-explicit inputs)', () => {
    it('no-op edit round-trips start/end instants exactly (kills the post-save time jump)', async () => {
      const onEdit = vi.fn()
      const utcEvent: CalendarEvent = {
        ...event,
        id: 'tz-noop',
        start: '2026-07-07T14:00:00.000Z',
        end: '2026-07-07T14:30:00.000Z',
      }
      render(<CalendarEventChip event={utcEvent} style={style} onEdit={onEdit} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      await userEvent.click(screen.getByRole('button', { name: /save/i }))
      const saved = onEdit.mock.calls[0][0]
      expect(new Date(saved.start).getTime()).toBe(new Date(utcEvent.start).getTime())
      expect(new Date(saved.end).getTime()).toBe(new Date(utcEvent.end).getTime())
    })

    it('seeds draft start/end from the LOCAL wall-clock of an explicit-offset ISO event', async () => {
      const offsetEvent: CalendarEvent = {
        ...event,
        id: 'tz-seed',
        start: '2026-07-07T08:00:00+02:00',
        end: '2026-07-07T09:15:00+02:00',
      }
      const to12h = (d: Date): { hourStr: string; minuteStr: string; ampm: 'AM' | 'PM' } => {
        const h24 = d.getHours()
        const hour12 = h24 % 12 === 0 ? 12 : h24 % 12
        return {
          hourStr: String(hour12),
          minuteStr: String(d.getMinutes()).padStart(2, '0'),
          ampm: h24 < 12 ? 'AM' : 'PM',
        }
      }
      const expectedStart = to12h(new Date(offsetEvent.start))
      const expectedEnd = to12h(new Date(offsetEvent.end))

      render(<CalendarEventChip event={offsetEvent} style={style} onEdit={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))

      expect(screen.getByRole('spinbutton', { name: 'Start hour' })).toHaveValue(
        expectedStart.hourStr,
      )
      expect(screen.getByRole('spinbutton', { name: 'Start minute' })).toHaveValue(
        expectedStart.minuteStr,
      )
      expect(screen.getByRole('spinbutton', { name: 'End hour' })).toHaveValue(expectedEnd.hourStr)
      expect(screen.getByRole('spinbutton', { name: 'End minute' })).toHaveValue(
        expectedEnd.minuteStr,
      )

      // Each TimeInput (Start, then End) always renders both an AM and a PM button; DOM order
      // is stable (Start block before End block), so index 0 = Start's button, 1 = End's.
      const amButtons = screen.getAllByRole('button', { name: 'AM' })
      const pmButtons = screen.getAllByRole('button', { name: 'PM' })
      const startAmPmBtn = expectedStart.ampm === 'AM' ? amButtons[0] : pmButtons[0]
      const endAmPmBtn = expectedEnd.ampm === 'AM' ? amButtons[1] : pmButtons[1]
      expect(startAmPmBtn).toHaveAttribute('aria-pressed', 'true')
      expect(endAmPmBtn).toHaveAttribute('aria-pressed', 'true')
    })

    it('saves an edited time to the intended LOCAL wall-clock (verified via Date getters)', async () => {
      const onEdit = vi.fn()
      // +09:00 is far enough from any plausible runner zone that the calendar date WRITTEN in
      // the ISO string diverges from the TRUE local calendar date of the instant — exactly the
      // shape the UTC/local-date mismatch bug flips (anchor computed from the written date
      // instead of `new Date(event.start)`'s local getters).
      const offsetEvent: CalendarEvent = {
        ...event,
        id: 'tz-edit',
        start: '2026-07-07T01:00:00+09:00',
        end: '2026-07-07T02:00:00+09:00',
      }
      const trueLocalStart = new Date(offsetEvent.start)

      render(<CalendarEventChip event={offsetEvent} style={style} onEdit={onEdit} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      const startH = screen.getByRole('spinbutton', { name: 'Start hour' })
      fireEvent.change(startH, { target: { value: '10' } })
      fireEvent.blur(startH)
      // Force AM explicitly so the final draft hour is fully deterministic regardless of the
      // AM/PM the (possibly still-buggy) seed landed on.
      await userEvent.click(screen.getAllByRole('button', { name: 'AM' })[0])
      await userEvent.click(screen.getByRole('button', { name: /save/i }))
      const saved = onEdit.mock.calls[0][0]
      expect(new Date(saved.start).getHours()).toBe(10)
      expect(new Date(saved.start).getFullYear()).toBe(trueLocalStart.getFullYear())
      expect(new Date(saved.start).getMonth()).toBe(trueLocalStart.getMonth())
      expect(new Date(saved.start).getDate()).toBe(trueLocalStart.getDate())
    })

    it('local-overnight end: +1 day lands on the LOCAL calendar day after start, not the UTC one', async () => {
      const onEdit = vi.fn()
      // Same divergent-offset shape as above: the written ISO date is one calendar day ahead
      // of the TRUE local date of the instant in any zone west of +09:00.
      const localOvernightEvent: CalendarEvent = {
        ...event,
        id: 'tz-overnight',
        start: '2026-07-07T01:00:00+09:00',
        end: '2026-07-07T02:00:00+09:00',
      }
      const trueLocalStart = new Date(localOvernightEvent.start)
      const expectedEndLocalDay = new Date(
        trueLocalStart.getFullYear(),
        trueLocalStart.getMonth(),
        trueLocalStart.getDate() + 1,
      )

      render(<CalendarEventChip event={localOvernightEvent} style={style} onEdit={onEdit} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      // Force both Start and End to explicit, deterministic clock values (11:00 PM / 1:00 AM)
      // so the overnight branch is guaranteed to trigger regardless of what the (possibly
      // still-buggy) seed produced.
      const startH = screen.getByRole('spinbutton', { name: 'Start hour' })
      const startM = screen.getByRole('spinbutton', { name: 'Start minute' })
      fireEvent.change(startH, { target: { value: '11' } })
      fireEvent.blur(startH)
      fireEvent.change(startM, { target: { value: '0' } })
      fireEvent.blur(startM)
      await userEvent.click(screen.getAllByRole('button', { name: 'PM' })[0])

      const endH = screen.getByRole('spinbutton', { name: 'End hour' })
      const endM = screen.getByRole('spinbutton', { name: 'End minute' })
      fireEvent.change(endH, { target: { value: '1' } })
      fireEvent.blur(endH)
      fireEvent.change(endM, { target: { value: '0' } })
      fireEvent.blur(endM)
      await userEvent.click(screen.getAllByRole('button', { name: 'AM' })[1])

      await userEvent.click(screen.getByRole('button', { name: /save/i }))
      const saved = onEdit.mock.calls[0][0]
      const savedEndLocal = new Date(saved.end)
      expect(savedEndLocal.getFullYear()).toBe(expectedEndLocalDay.getFullYear())
      expect(savedEndLocal.getMonth()).toBe(expectedEndLocalDay.getMonth())
      expect(savedEndLocal.getDate()).toBe(expectedEndLocalDay.getDate())
    })
  })

  it('delete button rendered when onDelete provided', async () => {
    render(<CalendarEventChip event={event} style={style} onDelete={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })

  it('delete button absent when onDelete not provided', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('onDelete called and popover closes when delete button clicked', async () => {
    const onDelete = vi.fn()
    render(<CalendarEventChip event={event} style={style} onDelete={onDelete} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDelete).toHaveBeenCalledWith(event)
    expect(screen.queryByText('9:00–9:30 AM')).not.toBeInTheDocument()
  })

  describe('edit activity action', () => {
    it('hidden when onEditActivity is provided but event.activityId is absent', async () => {
      render(<CalendarEventChip event={event} style={style} onEditActivity={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      // Anchor: popover actually opened (guards against a vacuous pass if a refactor stops the
      // click from opening it, which would make the "Edit activity" absence assertion trivial).
      expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Edit activity' })).not.toBeInTheDocument()
    })

    it('hidden when event.activityId is explicitly null', async () => {
      const nullActivity: CalendarEvent = { ...event, activityId: null }
      render(<CalendarEventChip event={nullActivity} style={style} onEditActivity={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Edit activity' })).not.toBeInTheDocument()
    })

    it('hidden when event.activityId is present but no onEditActivity handler is provided', async () => {
      const withActivity: CalendarEvent = { ...event, activityId: 'act-1' }
      render(<CalendarEventChip event={withActivity} style={style} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Edit activity' })).not.toBeInTheDocument()
    })

    it('rendered and fires onEditActivity with the event when activityId and handler are both present', async () => {
      const onEditActivity = vi.fn()
      const withActivity: CalendarEvent = { ...event, activityId: 'act-1' }
      render(
        <CalendarEventChip event={withActivity} style={style} onEditActivity={onEditActivity} />,
      )
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit activity' }))
      expect(onEditActivity).toHaveBeenCalledWith(withActivity)
    })
  })

  describe('duplicate action', () => {
    it('rendered whenever onDuplicate is provided (no activityId requirement)', async () => {
      render(<CalendarEventChip event={event} style={style} onDuplicate={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      expect(screen.getByRole('button', { name: 'Duplicate' })).toBeInTheDocument()
    })

    it('absent when onDuplicate not provided', async () => {
      render(<CalendarEventChip event={event} style={style} onDelete={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Duplicate' })).not.toBeInTheDocument()
    })

    it('fires onDuplicate with the event and closes the popover', async () => {
      const onDuplicate = vi.fn()
      render(<CalendarEventChip event={event} style={style} onDuplicate={onDuplicate} />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Duplicate' }))
      expect(onDuplicate).toHaveBeenCalledWith(event)
      expect(screen.queryByText('9:00–9:30 AM')).not.toBeInTheDocument()
    })
  })

  it('renderPopover slot rendered when provided', async () => {
    render(
      <CalendarEventChip
        event={event}
        style={style}
        renderPopover={() => <span>custom slot</span>}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByText('custom slot')).toBeInTheDocument()
  })

  it('shows start time when height > 4%', () => {
    const tallStyle = { ...style, height: '10%' }
    render(<CalendarEventChip event={event} style={tallStyle} />)
    expect(screen.getByText('9:00')).toBeInTheDocument()
  })

  it('shows start time on a short grid chip too (#268: no height threshold)', () => {
    const shortStyle = { ...style, height: '3%' }
    render(<CalendarEventChip event={event} style={shortStyle} />)
    expect(screen.getByText('9:00')).toBeInTheDocument()
  })

  it('fires onClick prop when chip clicked', async () => {
    const onClick = vi.fn()
    render(<CalendarEventChip event={event} style={style} onClick={onClick} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(onClick).toHaveBeenCalledWith(event)
  })

  it('Enter on the focused chip fires onClick once (the native click)', async () => {
    const onClick = vi.fn()
    render(<CalendarEventChip event={event} style={style} onClick={onClick} />)
    const btn = screen.getByRole('button', { name: /team standup/i })
    btn.focus()
    await userEvent.keyboard('{Enter}')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledWith(event)
  })

  it('Space on the focused chip fires onClick once', async () => {
    const onClick = vi.fn()
    render(<CalendarEventChip event={event} style={style} onClick={onClick} />)
    screen.getByRole('button', { name: /team standup/i }).focus()
    await userEvent.keyboard(' ')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledWith(event)
  })

  it('does not fire onClick for non-Enter/Space keydown', () => {
    const onClick = vi.fn()
    const { getByRole } = render(
      <CalendarEventChip event={event} style={style} onClick={onClick} />,
    )
    const btn = getByRole('button', { name: /team standup/i })
    btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('formats cross-period time range correctly', async () => {
    const crossEvent: CalendarEvent = {
      id: '2',
      title: 'Long meeting',
      start: '2026-05-04T10:00:00',
      end: '2026-05-04T14:00:00',
    }
    render(<CalendarEventChip event={crossEvent} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /long meeting/i }))
    expect(screen.getByText('10:00 AM–2:00 PM')).toBeInTheDocument()
  })

  it('formats PM-only time range correctly', async () => {
    const pmEvent: CalendarEvent = {
      id: '3',
      title: 'PM meeting',
      start: '2026-05-04T13:00:00',
      end: '2026-05-04T14:00:00',
    }
    render(<CalendarEventChip event={pmEvent} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /pm meeting/i }))
    expect(screen.getByText('1:00–2:00 PM')).toBeInTheDocument()
  })

  it('formats midnight (12 AM) correctly', async () => {
    const midnightEvent: CalendarEvent = {
      id: '4',
      title: 'Midnight event',
      start: '2026-05-04T00:00:00',
      end: '2026-05-04T00:30:00',
    }
    render(<CalendarEventChip event={midnightEvent} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /midnight event/i }))
    expect(screen.getByText('12:00–12:30 AM')).toBeInTheDocument()
  })

  it('hides start time when height is non-string (numeric)', () => {
    const numericHeightStyle = { ...style, height: 5 }
    render(<CalendarEventChip event={event} style={numericHeightStyle as React.CSSProperties} />)
    expect(screen.queryByText('9:00')).not.toBeInTheDocument()
  })

  describe('use24h', () => {
    it('shows start time in 24h format on chip when use24h is set', () => {
      const tallStyle = { ...style, height: '10%' }
      render(<CalendarEventChip event={event} style={tallStyle} use24h />)
      expect(screen.getByText('09:00')).toBeInTheDocument()
      expect(screen.queryByText('9:00')).not.toBeInTheDocument()
    })

    it('chip name contains the 24h time range when use24h is set', () => {
      render(<CalendarEventChip event={event} style={style} use24h />)
      const btn = screen.getByRole('button', { name: 'Team standup , 09:00–09:30 , Monday, May 4' })
      expect(btn).not.toHaveAttribute('aria-label')
    })

    it('popover shows 24h time range when use24h is set', async () => {
      render(<CalendarEventChip event={event} style={style} use24h />)
      await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
      expect(screen.getByText('09:00–09:30')).toBeInTheDocument()
    })

    it('formats cross-period 24h time range without AM/PM', async () => {
      const crossEvent: CalendarEvent = {
        id: '2',
        title: 'Long meeting',
        start: '2026-05-04T10:00:00',
        end: '2026-05-04T14:00:00',
      }
      render(<CalendarEventChip event={crossEvent} style={style} use24h />)
      await userEvent.click(screen.getByRole('button', { name: /long meeting/i }))
      expect(screen.getByText('10:00–14:00')).toBeInTheDocument()
    })

    it('defaults to 12h format when use24h is omitted', () => {
      render(<CalendarEventChip event={event} style={style} />)
      expect(
        screen.getByRole('button', { name: 'Team standup , 9:00–9:30 AM , Monday, May 4' }),
      ).toBeInTheDocument()
    })
  })

  describe('expanded mode', () => {
    it('shows full time range in chip when expanded', () => {
      const shortStyle = { ...style, height: '2%' }
      render(<CalendarEventChip event={event} style={shortStyle} expanded />)
      const chip = screen.getByRole('button', { name: /team standup/i })
      expect(chip).toHaveTextContent('9:00–9:30 AM')
    })

    it('does not show bare start time when expanded', () => {
      render(<CalendarEventChip event={event} style={style} expanded />)
      expect(screen.queryByText('9:00')).not.toBeInTheDocument()
    })

    it('shows location in chip when expanded and location present', () => {
      const withLoc = { ...event, location: 'Zoom' }
      render(<CalendarEventChip event={withLoc} style={style} expanded />)
      const chip = screen.getByRole('button', { name: /team standup/i })
      expect(chip).toHaveTextContent('Zoom')
    })

    it('shows description in chip when expanded and description present', () => {
      const withDesc = { ...event, description: 'Daily sync' }
      render(<CalendarEventChip event={withDesc} style={style} expanded />)
      const chip = screen.getByRole('button', { name: /team standup/i })
      expect(chip).toHaveTextContent('Daily sync')
    })

    it('does not show description in chip when not expanded', () => {
      const withDesc = { ...event, description: 'Daily sync' }
      render(<CalendarEventChip event={withDesc} style={style} />)
      const chip = screen.getByRole('button', { name: /team standup/i })
      expect(chip).not.toHaveTextContent('Daily sync')
    })
  })

  describe('color variants', () => {
    const cases: Array<[CalendarEventColor, string]> = [
      ['indigo', 'bg-event-indigo'],
      ['teal', 'bg-event-teal'],
      ['orange', 'bg-event-orange'],
      ['rose', 'bg-event-rose'],
      ['sky', 'bg-event-sky'],
      ['fuchsia', 'bg-event-fuchsia'],
      ['lime', 'bg-event-lime'],
      ['amber', 'bg-event-amber'],
      ['cyan', 'bg-event-cyan'],
    ]
    it.each(cases)('applies %s color class to chip', (color, expectedClass) => {
      const coloredEvent: CalendarEvent = { ...event, color }
      render(<CalendarEventChip event={coloredEvent} style={style} />)
      const button = screen.getAllByRole('button', { name: /team standup/i })[0]
      expect(button.parentElement?.className).toContain(expectedClass)
    })
  })
})

describe('recurrence controls removed from the chip edit popover', () => {
  const eventWithRecurrence: CalendarEvent = {
    id: 'r1',
    title: 'Morning run',
    start: '2026-05-04T07:00:00',
    end: '2026-05-04T07:30:00',
    recurrenceDays: ['Mon', 'Wed', 'Fri'],
    recurrenceFrequency: 'weekly',
  }

  it('renders no Repeat select in the edit popover', async () => {
    render(<CalendarEventChip event={eventWithRecurrence} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /morning run/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.queryByRole('combobox', { name: 'Repeat' })).not.toBeInTheDocument()
  })

  it('renders no recurrence days group / day pills in the edit popover', async () => {
    render(<CalendarEventChip event={eventWithRecurrence} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /morning run/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.queryByRole('group', { name: /recurrence days/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Day: Mon' })).not.toBeInTheDocument()
  })

  it('editing a recurring event preserves its stored recurrence fields untouched (deprecated but functional)', async () => {
    const onEdit = vi.fn()
    render(<CalendarEventChip event={eventWithRecurrence} style={style} onEdit={onEdit} />)
    await userEvent.click(screen.getByRole('button', { name: /morning run/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.clear(screen.getByLabelText('Title'))
    await userEvent.type(screen.getByLabelText('Title'), 'Evening run')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(onEdit).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Evening run',
        recurrenceDays: ['Mon', 'Wed', 'Fri'],
        recurrenceFrequency: 'weekly',
      }),
    )
  })
})

describe('deprecated recurrence/series fields round-trip through an edit', () => {
  it('a typed onEdit handler still reads seriesDays and recurrenceCount, preserved by save', async () => {
    const seenSeriesDays: (readonly string[] | undefined)[] = []
    const seenRecurrenceCount: (number | undefined)[] = []
    const onEdit = (updated: CalendarEvent): void => {
      seenSeriesDays.push(updated.seriesDays)
      seenRecurrenceCount.push(updated.recurrenceCount)
    }
    const eventWithBothFields: CalendarEvent = {
      id: 's4',
      title: 'Typed fields',
      start: '2026-05-04T07:00:00',
      end: '2026-05-04T07:30:00',
      seriesDays: ['Mon'],
      recurrenceCount: 6,
    }
    render(<CalendarEventChip event={eventWithBothFields} style={style} onEdit={onEdit} />)
    await userEvent.click(screen.getByRole('button', { name: /typed fields/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(seenSeriesDays).toEqual([['Mon']])
    expect(seenRecurrenceCount).toEqual([6])
  })

  it('an untouched save on a day-less event does not mint any recurrenceDays', async () => {
    const onEdit = vi.fn()
    render(<CalendarEventChip event={event} style={style} onEdit={onEdit} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(onEdit).toHaveBeenCalledOnce()
    expect((onEdit.mock.calls[0][0] as CalendarEvent).recurrenceDays).toBeUndefined()
  })
})

describe('resize handles', () => {
  it('renders bottom resize handle with data-resize="end"', () => {
    const { container } = render(
      <CalendarEventChip event={event} style={style} onResizeStart={vi.fn()} />,
    )
    expect(container.querySelector('[data-resize="end"]')).toBeInTheDocument()
  })

  it('renders top resize handle with data-resize="start"', () => {
    const { container } = render(
      <CalendarEventChip event={event} style={style} onResizeStart={vi.fn()} />,
    )
    expect(container.querySelector('[data-resize="start"]')).toBeInTheDocument()
  })

  it('renders no resize strips and no grab cursor on a read-only chip (no drag handlers)', () => {
    const { container } = render(<CalendarEventChip event={event} style={style} />)
    expect(container.querySelector('[data-resize]')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /team standup/i }).className).not.toContain(
      'cursor-grab',
    )
  })

  it('renders no resize strips when only onMoveStart is wired', () => {
    const { container } = render(
      <CalendarEventChip event={event} style={style} onMoveStart={vi.fn()} />,
    )
    expect(container.querySelector('[data-resize]')).not.toBeInTheDocument()
  })

  it('pointerdown on bottom handle calls onResizeStart with event and "end"', () => {
    const onResizeStart = vi.fn()
    const { container } = render(
      <CalendarEventChip event={event} style={style} onResizeStart={onResizeStart} />,
    )
    const handle = container.querySelector('[data-resize="end"]') as HTMLElement
    fireEvent.pointerDown(handle)
    expect(onResizeStart).toHaveBeenCalledWith(event, 'end')
  })

  it('pointerdown on top handle calls onResizeStart with event and "start"', () => {
    const onResizeStart = vi.fn()
    const { container } = render(
      <CalendarEventChip event={event} style={style} onResizeStart={onResizeStart} />,
    )
    const handle = container.querySelector('[data-resize="start"]') as HTMLElement
    fireEvent.pointerDown(handle)
    expect(onResizeStart).toHaveBeenCalledWith(event, 'start')
  })

  it('pointerdown on chip body passes shiftKey=false to onMoveStart when no shift held', () => {
    const onMoveStart = vi.fn()
    render(<CalendarEventChip event={event} style={style} onMoveStart={onMoveStart} />)
    const chip = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(chip, { clientY: 250, clientX: 100, shiftKey: false })
    expect(onMoveStart).toHaveBeenCalledWith(event, 250, 100, false)
  })

  it('pointerdown on chip body passes shiftKey=true to onMoveStart when shift held', () => {
    const onMoveStart = vi.fn()
    render(<CalendarEventChip event={event} style={style} onMoveStart={onMoveStart} />)
    const chip = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(chip, { clientY: 250, clientX: 100, shiftKey: true })
    expect(onMoveStart).toHaveBeenCalledWith(event, 250, 100, true)
  })

  it('chip has cursor-grab class when onMoveStart is provided', () => {
    render(<CalendarEventChip event={event} style={style} onMoveStart={vi.fn()} />)
    const chip = screen.getByRole('button', { name: /team standup/i })
    expect(chip.className).toContain('cursor-grab')
  })

  it('chip does not have cursor-grab class when onMoveStart is not provided', () => {
    render(<CalendarEventChip event={event} style={style} />)
    const chip = screen.getByRole('button', { name: /team standup/i })
    expect(chip.className).not.toContain('cursor-grab')
  })
})

describe('CalendarEventChip complete toggle', () => {
  it('toggle button absent when onToggleComplete not provided', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.queryByRole('button', { name: /mark complete/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /mark incomplete/i })).not.toBeInTheDocument()
  })

  it('shows "Mark complete" for an incomplete event', async () => {
    render(<CalendarEventChip event={event} style={style} onToggleComplete={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByRole('button', { name: /mark complete/i })).toBeInTheDocument()
  })

  it('shows "Mark incomplete" for a completed event', async () => {
    const done: CalendarEvent = { ...event, completed: true }
    render(<CalendarEventChip event={done} style={style} onToggleComplete={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByRole('button', { name: /mark incomplete/i })).toBeInTheDocument()
  })

  it('clicking the toggle calls onToggleComplete with the event', async () => {
    const onToggleComplete = vi.fn()
    render(<CalendarEventChip event={event} style={style} onToggleComplete={onToggleComplete} />)
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: /mark complete/i }))
    expect(onToggleComplete).toHaveBeenCalledWith(event)
  })

  it('toggle renders alongside Edit and Delete in the action row', async () => {
    render(
      <CalendarEventChip
        event={event}
        style={style}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleComplete={vi.fn()}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /mark complete/i })).toBeInTheDocument()
  })

  it('strikes through the completed event title on the chip', () => {
    const done: CalendarEvent = { ...event, completed: true }
    render(<CalendarEventChip event={done} style={style} />)
    expect(screen.getByText('Team standup').className).toContain('line-through')
  })

  it('does not strike through an incomplete event title', () => {
    render(<CalendarEventChip event={event} style={style} />)
    expect(screen.getByText('Team standup').className).not.toContain('line-through')
  })
})

describe('inline complete circle', () => {
  const completable = { ...event, completable: true }

  it('renders no checkbox when completable is unset', () => {
    render(<CalendarEventChip event={event} style={style} onToggleComplete={vi.fn()} />)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('renders no checkbox when onToggleComplete is missing', () => {
    render(<CalendarEventChip event={completable} style={style} />)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })

  it('renders checkbox when completable and handler wired', () => {
    render(<CalendarEventChip event={completable} style={style} onToggleComplete={vi.fn()} />)
    expect(screen.getByRole('checkbox', { name: 'Mark complete' })).toBeInTheDocument()
  })

  it('click fires onToggleComplete with the event and does NOT open the popover', async () => {
    const onToggleComplete = vi.fn()
    render(
      <CalendarEventChip event={completable} style={style} onToggleComplete={onToggleComplete} />,
    )
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark complete' }))
    expect(onToggleComplete).toHaveBeenCalledWith(completable)
    expect(screen.queryByText('9:00–9:30 AM')).not.toBeInTheDocument() // popover content absent
  })

  it('pointerdown on the circle never starts a move drag', () => {
    const onMoveStart = vi.fn()
    render(
      <CalendarEventChip
        event={completable}
        style={style}
        onToggleComplete={vi.fn()}
        onMoveStart={onMoveStart}
      />,
    )
    fireEvent.pointerDown(screen.getByRole('checkbox', { name: 'Mark complete' }))
    expect(onMoveStart).not.toHaveBeenCalled()
  })

  it('reflects completed state via aria-checked and flipped label', () => {
    render(
      <CalendarEventChip
        event={{ ...completable, completed: true }}
        style={style}
        onToggleComplete={vi.fn()}
      />,
    )
    const box = screen.getByRole('checkbox', { name: 'Mark incomplete' })
    expect(box).toHaveAttribute('aria-checked', 'true')
  })

  describe('adornment cluster', () => {
    it('title sits flush left with no legacy indent, reserving space for the cluster via padding', () => {
      const completable = { ...event, completable: true }
      render(<CalendarEventChip event={completable} style={style} onToggleComplete={vi.fn()} />)
      const title = screen.getByText('Team standup')
      expect(title.className).not.toContain('pl-3.5')
    })

    it('root chip container carries the group class for hover-reveal', () => {
      const { container } = render(<CalendarEventChip event={event} style={style} />)
      expect(container.firstElementChild?.className).toContain('group')
    })

    it('cluster order left to right is quick-edit, quick-delete, checkbox', () => {
      const completable = { ...event, completable: true }
      render(
        <CalendarEventChip
          event={completable}
          style={style}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
          onToggleComplete={vi.fn()}
        />,
      )
      const cluster = screen.getByRole('button', { name: 'Quick edit' })
        .parentElement as HTMLElement
      const buttons = Array.from(cluster.querySelectorAll('button'))
      expect(buttons.map((b) => b.getAttribute('role') ?? b.getAttribute('aria-label'))).toEqual([
        'Quick edit',
        'Quick delete',
        'checkbox',
      ])
    })

    it('quick edit button absent when onEdit not provided', () => {
      render(<CalendarEventChip event={event} style={style} />)
      expect(screen.queryByRole('button', { name: 'Quick edit' })).not.toBeInTheDocument()
    })

    it('quick delete button absent when onDelete not provided', () => {
      render(<CalendarEventChip event={event} style={style} />)
      expect(screen.queryByRole('button', { name: 'Quick delete' })).not.toBeInTheDocument()
    })

    it('clicking quick edit opens the popover directly in edit mode', async () => {
      render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
      await userEvent.click(screen.getByRole('button', { name: 'Quick edit' }))
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument()
      expect(screen.queryByText('9:00–9:30 AM')).not.toBeInTheDocument()
    })

    it('clicking quick delete calls onDelete without opening the popover', async () => {
      const onDelete = vi.fn()
      render(<CalendarEventChip event={event} style={style} onDelete={onDelete} />)
      await userEvent.click(screen.getByRole('button', { name: 'Quick delete' }))
      expect(onDelete).toHaveBeenCalledWith(event)
      expect(screen.queryByText('9:00–9:30 AM')).not.toBeInTheDocument()
    })

    it('quick edit pointerdown never starts a move drag', () => {
      const onMoveStart = vi.fn()
      render(
        <CalendarEventChip
          event={event}
          style={style}
          onEdit={vi.fn()}
          onMoveStart={onMoveStart}
        />,
      )
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Quick edit' }))
      expect(onMoveStart).not.toHaveBeenCalled()
    })

    it('quick delete pointerdown never starts a move drag', () => {
      const onMoveStart = vi.fn()
      render(
        <CalendarEventChip
          event={event}
          style={style}
          onDelete={vi.fn()}
          onMoveStart={onMoveStart}
        />,
      )
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Quick delete' }))
      expect(onMoveStart).not.toHaveBeenCalled()
    })

    it('quick edit and quick delete carry hover/focus reveal classes rather than display:none', () => {
      render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} onDelete={vi.fn()} />)
      const editBtn = screen.getByRole('button', { name: 'Quick edit' })
      const deleteBtn = screen.getByRole('button', { name: 'Quick delete' })
      for (const btn of [editBtn, deleteBtn]) {
        expect(btn.className).toContain('opacity-0')
        expect(btn.className).toContain('pointer-events-none')
        expect(btn.className).toContain('group-hover:opacity-100')
        expect(btn.className).toContain('group-hover:pointer-events-auto')
        expect(btn.className).toContain('focus-visible:opacity-100')
        expect(btn).not.toHaveClass('hidden')
      }
    })

    it('checkbox reveals on hover / focus like quick edit, inline within the cluster (#268)', () => {
      render(
        <CalendarEventChip
          event={{ ...event, completable: true }}
          style={style}
          onToggleComplete={vi.fn()}
        />,
      )
      const box = screen.getByRole('checkbox', { name: 'Mark complete' })
      for (const cls of REVEAL_CLASSES) expect(box).toHaveClass(cls)
      expect(box.className).not.toContain('absolute')
      expect(box).not.toHaveClass('hidden')
    })

    it('cluster wrapper is absolutely positioned in the chip corner, not inline in the title flow', () => {
      render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
      const cluster = screen.getByRole('button', { name: 'Quick edit' }).parentElement
      expect(cluster?.className).toContain('absolute')
      expect(cluster?.className).toContain('right-0')
      expect(cluster?.className).toContain('top-0')
    })

    it('no cluster button is a descendant of the trigger button (axe nested-interactive)', () => {
      const completable = { ...event, completable: true }
      render(
        <CalendarEventChip
          event={completable}
          style={style}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
          onToggleComplete={vi.fn()}
        />,
      )
      const trigger = screen.getByRole('button', { name: /team standup/i })
      const editBtn = screen.getByRole('button', { name: 'Quick edit' })
      const deleteBtn = screen.getByRole('button', { name: 'Quick delete' })
      const checkbox = screen.getByRole('checkbox', { name: 'Mark complete' })
      expect(trigger.contains(editBtn)).toBe(false)
      expect(trigger.contains(deleteBtn)).toBe(false)
      expect(trigger.contains(checkbox)).toBe(false)
    })

    it('the trigger button and the cluster are siblings under the chip root', () => {
      const { container } = render(
        <CalendarEventChip event={event} style={style} onEdit={vi.fn()} />,
      )
      const trigger = screen.getByRole('button', { name: /team standup/i })
      const editBtn = screen.getByRole('button', { name: 'Quick edit' })
      const root = container.firstElementChild
      // editBtn's direct parent is the cluster wrapper; the cluster wrapper's parent is root.
      expect(editBtn.parentElement?.parentElement).toBe(root)
      // the trigger button (via PopoverTrigger asChild, which adds no wrapper element) is a
      // direct child of root — a sibling of the cluster wrapper, not its ancestor.
      expect(trigger.parentElement).toBe(root)
    })
  })

  describe('lock', () => {
    it('lock button absent when onToggleLock not provided', () => {
      render(<CalendarEventChip event={event} style={style} />)
      expect(screen.queryByRole('button', { name: 'Lock event' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Unlock event' })).not.toBeInTheDocument()
    })

    it('lock button rendered when onToggleLock provided and event unlocked', () => {
      render(<CalendarEventChip event={event} style={style} onToggleLock={vi.fn()} />)
      expect(screen.getByRole('button', { name: 'Lock event' })).toBeInTheDocument()
    })

    it('lock button labeled Unlock event when event is already locked', () => {
      const locked = { ...event, locked: true }
      render(<CalendarEventChip event={locked} style={style} onToggleLock={vi.fn()} />)
      expect(screen.getByRole('button', { name: 'Unlock event' })).toBeInTheDocument()
    })

    it('custom lockLabel / unlockLabel name the button in each state (#207)', async () => {
      const onToggleLock = vi.fn()
      const { rerender } = render(
        <CalendarEventChip
          event={event}
          style={style}
          onToggleLock={onToggleLock}
          lockLabel="Fix event"
          unlockLabel="Unfix event"
        />,
      )
      expect(screen.queryByRole('button', { name: 'Lock event' })).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Fix event' }))
      expect(onToggleLock).toHaveBeenCalledWith(event)
      rerender(
        <CalendarEventChip
          event={{ ...event, locked: true }}
          style={style}
          onToggleLock={onToggleLock}
          lockLabel="Fix event"
          unlockLabel="Unfix event"
        />,
      )
      expect(screen.getByRole('button', { name: 'Unfix event' })).toBeInTheDocument()
    })

    it('the lock button of an unlocked event reveals on hover / focus (#268)', () => {
      render(<CalendarEventChip event={event} style={style} onToggleLock={vi.fn()} />)
      const lockBtn = screen.getByRole('button', { name: 'Lock event' })
      for (const cls of REVEAL_CLASSES) expect(lockBtn).toHaveClass(cls)
    })

    it('the lock button of a locked event shows at rest (#268)', () => {
      render(
        <CalendarEventChip
          event={{ ...event, locked: true }}
          style={style}
          onToggleLock={vi.fn()}
        />,
      )
      const lockBtn = screen.getByRole('button', { name: 'Unlock event' })
      expect(lockBtn).not.toHaveClass('opacity-0')
      expect(lockBtn).not.toHaveClass('pointer-events-none')
    })

    it('names the action, not the state: no aria-pressed in either state (#212)', () => {
      const { rerender } = render(
        <CalendarEventChip event={event} style={style} onToggleLock={vi.fn()} />,
      )
      expect(screen.getByRole('button', { name: 'Lock event' })).not.toHaveAttribute('aria-pressed')
      rerender(
        <CalendarEventChip
          event={{ ...event, locked: true }}
          style={style}
          onToggleLock={vi.fn()}
        />,
      )
      expect(screen.getByRole('button', { name: 'Unlock event' })).not.toHaveAttribute(
        'aria-pressed',
      )
    })

    it("the popover's lock button swaps LockOpen and Lock with the locked state (#235)", async () => {
      const { rerender } = render(
        <CalendarEventChip event={event} style={style} onToggleLock={vi.fn()} />,
      )
      await userEvent.click(screen.getByRole('button', { name: /^Team standup/ }))
      const dialog = screen.getByRole('dialog')
      const open = within(dialog).getByRole('button', { name: 'Lock event' }).querySelector('svg')
      expect(open).toHaveClass('lucide-lock-open')
      rerender(
        <CalendarEventChip
          event={{ ...event, locked: true }}
          style={style}
          onToggleLock={vi.fn()}
        />,
      )
      const closed = within(screen.getByRole('dialog'))
        .getByRole('button', { name: 'Unlock event' })
        .querySelector('svg')
      expect(closed).toHaveClass('lucide-lock')
      expect(closed).not.toHaveClass('lucide-lock-open')
    })

    it('clicking the lock button calls onToggleLock with the event and does not open the popover', async () => {
      const onToggleLock = vi.fn()
      render(<CalendarEventChip event={event} style={style} onToggleLock={onToggleLock} />)
      await userEvent.click(screen.getByRole('button', { name: 'Lock event' }))
      expect(onToggleLock).toHaveBeenCalledWith(event)
      expect(screen.queryByText('9:00–9:30 AM')).not.toBeInTheDocument()
    })

    it('lock button pointerdown never starts a move drag', () => {
      const onMoveStart = vi.fn()
      render(
        <CalendarEventChip
          event={event}
          style={style}
          onToggleLock={vi.fn()}
          onMoveStart={onMoveStart}
        />,
      )
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Lock event' }))
      expect(onMoveStart).not.toHaveBeenCalled()
    })

    it('cluster order left to right is quick-edit, quick-delete, checkbox, lock', () => {
      const completable = { ...event, completable: true }
      render(
        <CalendarEventChip
          event={completable}
          style={style}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
          onToggleComplete={vi.fn()}
          onToggleLock={vi.fn()}
        />,
      )
      const cluster = screen.getByRole('button', { name: 'Quick edit' })
        .parentElement as HTMLElement
      const buttons = Array.from(cluster.querySelectorAll('button'))
      expect(buttons.map((b) => b.getAttribute('role') ?? b.getAttribute('aria-label'))).toEqual([
        'Quick edit',
        'Quick delete',
        'checkbox',
        'Lock event',
      ])
    })

    describe('locked event gating (move/resize only — everything else still works)', () => {
      const lockedEvent = { ...event, locked: true }

      it('pointerdown on the trigger does not call onMoveStart when locked', () => {
        const onMoveStart = vi.fn()
        render(<CalendarEventChip event={lockedEvent} style={style} onMoveStart={onMoveStart} />)
        const chip = screen.getByRole('button', { name: /team standup/i })
        fireEvent.pointerDown(chip, { clientY: 250, clientX: 100 })
        expect(onMoveStart).not.toHaveBeenCalled()
      })

      it('resize strips are not rendered when locked', () => {
        const { container } = render(
          <CalendarEventChip event={lockedEvent} style={style} onResizeStart={vi.fn()} />,
        )
        expect(container.querySelector('[data-resize="start"]')).not.toBeInTheDocument()
        expect(container.querySelector('[data-resize="end"]')).not.toBeInTheDocument()
      })

      it('resize strips are rendered when not locked', () => {
        const { container } = render(
          <CalendarEventChip event={event} style={style} onResizeStart={vi.fn()} />,
        )
        expect(container.querySelector('[data-resize="start"]')).toBeInTheDocument()
        expect(container.querySelector('[data-resize="end"]')).toBeInTheDocument()
      })

      it('cursor-grab class is absent when locked even though onMoveStart is provided', () => {
        render(<CalendarEventChip event={lockedEvent} style={style} onMoveStart={vi.fn()} />)
        const chip = screen.getByRole('button', { name: /team standup/i })
        expect(chip.className).not.toContain('cursor-grab')
      })

      it('popover still opens on click when locked', async () => {
        render(<CalendarEventChip event={lockedEvent} style={style} />)
        await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
        expect(screen.getByText('9:00–9:30 AM')).toBeInTheDocument()
      })

      it('quick edit still opens edit mode when locked', async () => {
        render(<CalendarEventChip event={lockedEvent} style={style} onEdit={vi.fn()} />)
        await userEvent.click(screen.getByRole('button', { name: 'Quick edit' }))
        expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument()
      })

      it('quick delete still calls onDelete when locked', async () => {
        const onDelete = vi.fn()
        render(<CalendarEventChip event={lockedEvent} style={style} onDelete={onDelete} />)
        await userEvent.click(screen.getByRole('button', { name: 'Quick delete' }))
        expect(onDelete).toHaveBeenCalledWith(lockedEvent)
      })

      it('complete toggle still works when locked', async () => {
        const onToggleComplete = vi.fn()
        render(
          <CalendarEventChip
            event={lockedEvent}
            style={style}
            onToggleComplete={onToggleComplete}
          />,
        )
        await userEvent.click(screen.getByRole('button', { name: /team standup/i }))
        await userEvent.click(screen.getByRole('button', { name: /mark complete/i }))
        expect(onToggleComplete).toHaveBeenCalledWith(lockedEvent)
      })

      describe('allowLockedDrag', () => {
        it('lets a locked chip start a move and shows the grab cursor', () => {
          const onMoveStart = vi.fn()
          render(
            <CalendarEventChip
              event={lockedEvent}
              style={style}
              onMoveStart={onMoveStart}
              allowLockedDrag
            />,
          )
          const chip = screen.getByRole('button', { name: /team standup/i })
          expect(chip.className).toContain('cursor-grab')
          fireEvent.pointerDown(chip, { clientY: 250, clientX: 100 })
          expect(onMoveStart).toHaveBeenCalledWith(lockedEvent, 250, 100, false)
        })

        it('renders the resize strips on a locked chip and starts a resize from them', () => {
          const onResizeStart = vi.fn()
          const { container } = render(
            <CalendarEventChip
              event={lockedEvent}
              style={style}
              onResizeStart={onResizeStart}
              allowLockedDrag
            />,
          )
          fireEvent.pointerDown(container.querySelector('[data-resize="end"]')!)
          expect(onResizeStart).toHaveBeenCalledWith(lockedEvent, 'end')
        })
      })
    })

    it('a typed onToggleLock handler can read event.locked with no cast (compile-time proof)', () => {
      const seenLocked: (boolean | undefined)[] = []
      const onToggleLock = (updated: CalendarEvent): void => {
        seenLocked.push(updated.locked)
      }
      const lockableEvent: CalendarEvent = { ...event, locked: false }
      render(<CalendarEventChip event={lockableEvent} style={style} onToggleLock={onToggleLock} />)
      fireEvent.click(screen.getByRole('button', { name: 'Lock event' }))
      expect(seenLocked).toEqual([false])
    })
  })

  describe('barrel dist-reachability (locked + onToggleLock)', () => {
    it('CalendarEvent.locked and CalendarEventChipProps.onToggleLock are usable via the package barrel with no cast', () => {
      const barrelEvent: BarrelCalendarEvent = { ...event, locked: true }
      const handler: NonNullable<BarrelCalendarEventChipProps['onToggleLock']> = (e) => {
        expect(e.locked).toBe(true)
      }
      handler(barrelEvent)
    })
  })

  describe('inline streak', () => {
    it('renders flame count next to the time when streak > 0', () => {
      render(<CalendarEventChip event={{ ...event, streak: 4 }} style={style} />)
      expect(screen.getByText('4')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /4-day streak/ })).toBeInTheDocument()
    })

    it('streak text is sr-only, with no aria-label on any role-less span', () => {
      const { container } = render(
        <CalendarEventChip event={{ ...event, streak: 3 }} style={style} />,
      )
      expect(
        screen.getByRole('button', {
          name: 'Team standup 3-day streak , 9:00–9:30 AM , Monday, May 4',
        }),
      ).toBeVisible()
      expect(container.querySelector('[aria-label*="streak"]')).toBeNull()
      expect(
        Array.from(container.querySelectorAll('.sr-only')).some((el) =>
          /3-day streak/.test(el.textContent ?? ''),
        ),
      ).toBe(true)
    })

    it('renders no streak at 0 or undefined', () => {
      const { rerender } = render(
        <CalendarEventChip event={{ ...event, streak: 0 }} style={style} />,
      )
      expect(screen.queryByText(/streak/)).not.toBeInTheDocument()
      rerender(<CalendarEventChip event={event} style={style} />)
      expect(screen.queryByText(/streak/)).not.toBeInTheDocument()
    })

    it('streak stays beside the start time on short chips (#268)', () => {
      render(
        <CalendarEventChip event={{ ...event, streak: 4 }} style={{ ...style, height: '3%' }} />,
      )
      expect(screen.getByRole('button', { name: /4-day streak/ })).toBeInTheDocument()
    })

    it('streak hides with the time line when the chip is not in a grid', () => {
      render(<CalendarEventChip event={{ ...event, streak: 4 }} style={{ position: 'static' }} />)
      expect(screen.queryByText(/streak/)).not.toBeInTheDocument()
    })

    it('streak renders on the expanded time-range line too', () => {
      render(<CalendarEventChip event={{ ...event, streak: 4 }} style={style} expanded />)
      expect(screen.getByRole('button', { name: /4-day streak/ })).toBeInTheDocument()
    })
  })
})

describe('event popover side (#206)', () => {
  const PHONE_WIDTH = 390
  const DESKTOP_WIDTH = 1280

  function mockChipRect(left: number, right: number): void {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const isChipRoot = this.classList.contains('group')
      const x = isChipRoot ? left : 0
      const width = isChipRoot ? right - left : 0
      return {
        x,
        y: 0,
        left: x,
        right: x + width,
        top: 0,
        bottom: 0,
        width,
        height: 0,
        toJSON: () => ({}),
      } as DOMRect
    })
  }

  function setViewportWidth(width: number): void {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(width)
  }

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('opens to the right when there is room beside the chip', async () => {
    setViewportWidth(DESKTOP_WIDTH)
    mockChipRect(100, 260)
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toHaveAttribute(
      'data-side',
      'right',
    )
  })

  it('stays beside the chip when only the left side has room (Radix flips it)', async () => {
    setViewportWidth(PHONE_WIDTH)
    mockChipRect(330, 370)
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
    expect(screen.getByRole('dialog', { name: 'Team standup' })).not.toHaveAttribute(
      'data-side',
      'bottom',
    )
  })

  it('opens below the chip when neither side has room', async () => {
    setViewportWidth(PHONE_WIDTH)
    mockChipRect(150, 190)
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toHaveAttribute(
      'data-side',
      'bottom',
    )
  })

  it('quick edit picks the side the same way', async () => {
    setViewportWidth(PHONE_WIDTH)
    mockChipRect(150, 190)
    render(<CalendarEventChip event={event} style={style} onEdit={() => {}} />)
    await userEvent.click(screen.getByRole('button', { name: 'Quick edit' }))
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toHaveAttribute(
      'data-side',
      'bottom',
    )
  })

  it('caps the popover width to the viewport', async () => {
    render(<CalendarEventChip event={event} style={style} />)
    await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toHaveClass(
      'max-w-[calc(100vw-1rem)]',
    )
  })
})

describe('event popover name (#222)', () => {
  it('names the dialog by the title when the renderPopover slot is used', async () => {
    render(
      <CalendarEventChip event={event} style={style} renderPopover={() => <p>custom content</p>} />,
    )
    await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toHaveTextContent('custom content')
  })

  it('keeps the name after switching to edit mode from the popover', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
  })

  it('names the dialog when quick edit opens it straight into edit mode', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Quick edit' }))
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
  })
})

// #233: below `sm` the chip renders no cluster, so lock has to be reachable from the popover.
describe('popover lock action (#233)', () => {
  async function openPopover(): Promise<void> {
    await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
  }

  it('renders no lock action when onToggleLock is not wired', async () => {
    render(<CalendarEventChip event={event} style={style} onEdit={vi.fn()} />)
    await openPopover()
    const dialog = screen.getByRole('dialog', { name: 'Team standup' })
    expect(within(dialog).queryByRole('button', { name: /lock event/i })).not.toBeInTheDocument()
  })

  it('names the action for a press on an unlocked event and fires onToggleLock', async () => {
    const onToggleLock = vi.fn()
    render(<CalendarEventChip event={event} style={style} onToggleLock={onToggleLock} />)
    await openPopover()
    const dialog = screen.getByRole('dialog', { name: 'Team standup' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lock event' }))
    expect(onToggleLock).toHaveBeenCalledWith(event)
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
  })

  it('uses unlockLabel on a locked event and lockLabel on an unlocked one', async () => {
    const { rerender } = render(
      <CalendarEventChip
        event={{ ...event, locked: true }}
        style={style}
        onToggleLock={vi.fn()}
        lockLabel="Pin session"
        unlockLabel="Unpin session"
      />,
    )
    await openPopover()
    const dialog = screen.getByRole('dialog', { name: 'Team standup' })
    expect(within(dialog).getByRole('button', { name: 'Unpin session' })).toBeInTheDocument()
    rerender(
      <CalendarEventChip
        event={{ ...event, locked: false }}
        style={style}
        onToggleLock={vi.fn()}
        lockLabel="Pin session"
        unlockLabel="Unpin session"
      />,
    )
    expect(within(dialog).getByRole('button', { name: 'Pin session' })).toBeInTheDocument()
  })
})

describe('resting lock indicator (#242)', () => {
  it('names a locked chip ", locked" in its trigger and draws an aria-hidden tap-through lock', () => {
    const { container } = render(
      <CalendarEventChip event={{ ...event, locked: true }} style={style} onToggleLock={vi.fn()} />,
    )
    expect(screen.getByRole('button', { name: /, locked/ })).toBeInTheDocument()
    const indicator = container.querySelector('span[aria-hidden="true"].pointer-events-none')
    // It steps aside from `sm` up for the cluster's lock, and comes back inside a container too
    // narrow for the cluster (#268).
    expect(indicator).toHaveClass('sm:hidden', '[@container(max-width:79.98px)]:flex')
    expect(indicator?.className).toContain('[@media(pointer:coarse)]:flex')
  })

  it('renders neither on an unlocked chip', () => {
    const { container } = render(
      <CalendarEventChip event={event} style={style} onToggleLock={vi.fn()} />,
    )
    expect(screen.queryByText(', locked')).toBeNull()
    expect(container.querySelector('span[aria-hidden="true"].pointer-events-none')).toBeNull()
  })
})

describe('multi-select (company-ops#33)', () => {
  const TIMERS: Parameters<typeof vi.useFakeTimers>[0] = {
    toFake: ['Date', 'setTimeout', 'clearTimeout'],
  }

  afterEach(() => {
    vi.useRealTimers()
  })

  it('a selected chip draws a ring and names itself ", selected" without aria-pressed', () => {
    const { container } = render(<CalendarEventChip event={event} style={style} selected />)
    const trigger = screen.getByRole('button', {
      name: 'Team standup , 9:00–9:30 AM , Monday, May 4 , selected',
    })
    expect(trigger).not.toHaveAttribute('aria-pressed')
    expect((container.firstChild as HTMLElement).className).toContain('ring-2')
  })

  it('an unselected chip has neither the ring nor the selected text', () => {
    const { container } = render(<CalendarEventChip event={event} style={style} />)
    expect(screen.queryByText(', selected')).toBeNull()
    expect((container.firstChild as HTMLElement).className).not.toContain('ring-2')
  })

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['Cmd', { metaKey: true }],
  ])('%s+click toggles selection instead of opening the popover or firing onClick', (_, mod) => {
    const onSelectToggle = vi.fn()
    const onClick = vi.fn()
    render(
      <CalendarEventChip
        event={event}
        style={style}
        onClick={onClick}
        onSelectToggle={onSelectToggle}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /team standup/i }), mod)
    expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(event)
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('a plain click still opens the popover and fires onClick when onSelectToggle is wired', () => {
    const onSelectToggle = vi.fn()
    const onClick = vi.fn()
    render(
      <CalendarEventChip
        event={event}
        style={style}
        onClick={onClick}
        onSelectToggle={onSelectToggle}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(onSelectToggle).not.toHaveBeenCalled()
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
  })

  it('Ctrl+click without onSelectToggle keeps opening the popover', () => {
    render(<CalendarEventChip event={event} style={style} />)
    fireEvent.click(screen.getByRole('button', { name: /team standup/i }), { ctrlKey: true })
    expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
  })

  it('Ctrl+Enter toggles selection from the keyboard without opening the popover', async () => {
    const onSelectToggle = vi.fn()
    const onClick = vi.fn()
    render(
      <CalendarEventChip
        event={event}
        style={style}
        onClick={onClick}
        onSelectToggle={onSelectToggle}
      />,
    )
    screen.getByRole('button', { name: /team standup/i }).focus()
    await userEvent.keyboard('{Control>}{Enter}{/Control}')
    expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(event)
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Ctrl/Cmd+Space toggles selection from the keyboard too', () => {
    const onSelectToggle = vi.fn()
    render(<CalendarEventChip event={event} style={style} onSelectToggle={onSelectToggle} />)
    fireEvent.keyDown(screen.getByRole('button', { name: /team standup/i }), {
      key: ' ',
      metaKey: true,
    })
    expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(event)
  })

  it('suppresses a contextmenu that arrives while the touch long press is pending (#314)', () => {
    vi.useFakeTimers(TIMERS)
    const onSelectToggle = vi.fn()
    render(<CalendarEventChip event={event} style={style} onSelectToggle={onSelectToggle} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(400))
    expect(fireEvent.contextMenu(trigger)).toBe(false)
    // The contextmenu did not cancel the timer: the select still fires.
    expect(onSelectToggle).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(100))
    expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(event)
  })

  it('leaves a mouse right-click and an idle contextmenu alone (#314)', () => {
    vi.useFakeTimers(TIMERS)
    render(<CalendarEventChip event={event} style={style} onSelectToggle={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    expect(fireEvent.contextMenu(trigger)).toBe(true)
    fireEvent.pointerDown(trigger, { pointerType: 'mouse', clientX: 10, clientY: 10 })
    expect(fireEvent.contextMenu(trigger)).toBe(true)
  })

  it('leaves the contextmenu alone once the pending press is cancelled (#314)', () => {
    vi.useFakeTimers(TIMERS)
    render(<CalendarEventChip event={event} style={style} onSelectToggle={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    expect(fireEvent.contextMenu(trigger)).toBe(true)
  })

  it('a key press after a long press lets the keyboard context menu through', () => {
    vi.useFakeTimers(TIMERS)
    render(<CalendarEventChip event={event} style={style} onSelectToggle={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    // Shift+F10 / the ContextMenu key end the touch gesture's contextmenu suppression.
    fireEvent.keyDown(trigger, { key: 'F10', shiftKey: true })
    expect(fireEvent.contextMenu(trigger)).toBe(true)
  })

  it('a 500ms touch long-press toggles selection, and the click that ends it opens nothing', () => {
    vi.useFakeTimers(TIMERS)
    const onSelectToggle = vi.fn()
    const onClick = vi.fn()
    render(
      <CalendarEventChip
        event={event}
        style={style}
        onClick={onClick}
        onSelectToggle={onSelectToggle}
      />,
    )
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(499))
    expect(onSelectToggle).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(event)
    // The browser's contextmenu on a long press is suppressed.
    expect(fireEvent.contextMenu(trigger)).toBe(false)
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger)
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    // Suppression is one-shot: the next tap opens the popover.
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger)
    expect(onClick).toHaveBeenCalledOnce()
    expect(onSelectToggle).toHaveBeenCalledOnce()
  })

  describe('long press on a movable chip', () => {
    const at = { pointerType: 'touch', pointerId: 7, clientX: 10, clientY: 10 } as const

    function renderMovable() {
      vi.useFakeTimers(TIMERS)
      const onSelectToggle = vi.fn()
      const onClick = vi.fn()
      render(
        <CalendarEventChip
          event={event}
          style={style}
          onClick={onClick}
          onSelectToggle={onSelectToggle}
          onMoveStart={vi.fn()}
        />,
      )
      return { onSelectToggle, onClick, trigger: screen.getByRole('button', { name: /standup/i }) }
    }

    it('selects on release, not while the finger is down, and opens nothing', () => {
      const { onSelectToggle, onClick, trigger } = renderMovable()
      fireEvent.pointerDown(trigger, at)
      act(() => vi.advanceTimersByTime(900))
      expect(onSelectToggle).not.toHaveBeenCalled()
      expect(fireEvent.contextMenu(trigger)).toBe(false)
      fireEvent.pointerUp(trigger, at)
      expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(event)
      fireEvent.click(trigger)
      expect(onClick).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('stops swallowing clicks a while after the release', () => {
      const { onClick, trigger } = renderMovable()
      fireEvent.pointerDown(trigger, at)
      act(() => vi.advanceTimersByTime(500))
      fireEvent.pointerUp(trigger, at)
      act(() => vi.advanceTimersByTime(500))
      fireEvent.click(trigger)
      expect(onClick).toHaveBeenCalledOnce()
    })

    it.each([
      ['a release before 500ms', 499, (t: HTMLElement) => fireEvent.pointerUp(t, at)],
      ['a cancel', 900, (t: HTMLElement) => fireEvent.pointerCancel(t, at)],
      [
        'a drag after the hold',
        900,
        (t: HTMLElement) => {
          fireEvent.pointerMove(t, { ...at, clientY: 60 })
          fireEvent.pointerUp(t, { ...at, clientY: 60 })
        },
      ],
    ])('selects nothing after %s', (_, ms, finish) => {
      const { onSelectToggle, trigger } = renderMovable()
      fireEvent.pointerDown(trigger, at)
      act(() => vi.advanceTimersByTime(ms))
      finish(trigger)
      expect(onSelectToggle).not.toHaveBeenCalled()
    })
  })

  describe('a touch on a resize strip', () => {
    function press(chipHeight: number, pointerType: string, movable = true) {
      const onMoveStart = vi.fn()
      const onResizeStart = vi.fn()
      const onParentDown = vi.fn()
      render(
        <div onPointerDown={onParentDown}>
          <CalendarEventChip
            event={event}
            style={style}
            onMoveStart={movable ? onMoveStart : undefined}
            onResizeStart={onResizeStart}
          />
        </div>,
      )
      const trigger = screen.getByRole('button', { name: /standup/i })
      const strip = trigger.querySelector<HTMLElement>('[data-resize="end"]')!
      vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
        height: chipHeight,
      } as DOMRect)
      vi.spyOn(strip, 'getBoundingClientRect').mockReturnValue({ height: 6 } as DOMRect)
      fireEvent.pointerDown(strip, { pointerType, pointerId: 7 })
      return { onMoveStart, onResizeStart, onParentDown }
    }

    it('resizes a tall chip, and reaches the ancestors that watch for a swipe', () => {
      const { onMoveStart, onResizeStart, onParentDown } = press(36, 'touch')
      expect(onResizeStart).toHaveBeenCalledOnce()
      expect(onMoveStart).not.toHaveBeenCalled()
      expect(onParentDown).toHaveBeenCalledOnce()
    })

    it('moves a chip with under 24px between its strips', () => {
      const { onMoveStart, onResizeStart } = press(35, 'touch')
      expect(onMoveStart).toHaveBeenCalledOnce()
      expect(onResizeStart).not.toHaveBeenCalled()
    })

    it('resizes a short chip that cannot move', () => {
      expect(press(14, 'touch', false).onResizeStart).toHaveBeenCalledOnce()
    })

    it.each(['mouse', 'pen'])('a %s press resizes a short chip and stops there', (type) => {
      const { onMoveStart, onResizeStart, onParentDown } = press(14, type)
      expect(onResizeStart).toHaveBeenCalledOnce()
      expect(onMoveStart).not.toHaveBeenCalled()
      expect(onParentDown).not.toHaveBeenCalled()
    })

    it('leaves the touch gesture to the browser', () => {
      render(<CalendarEventChip event={event} style={style} onResizeStart={vi.fn()} />)
      for (const strip of document.querySelectorAll('[data-resize]')) {
        expect(strip).not.toHaveClass('touch-none')
      }
    })
  })

  describe('tapToSelect', () => {
    function renderChip(props: { readonly tapToSelect?: boolean; readonly wired?: boolean }) {
      const onSelectToggle = vi.fn()
      const onClick = vi.fn()
      render(
        <CalendarEventChip
          event={event}
          style={style}
          onClick={onClick}
          onSelectToggle={props.wired === false ? undefined : onSelectToggle}
          tapToSelect={props.tapToSelect}
        />,
      )
      return { onSelectToggle, onClick, trigger: screen.getByRole('button', { name: /standup/i }) }
    }

    function press(trigger: HTMLElement, pointerType: string): void {
      fireEvent.pointerDown(trigger, { pointerType, clientX: 10, clientY: 10 })
      fireEvent.pointerUp(trigger, { pointerType })
    }

    it('a tap toggles selection instead of opening the popover or firing onClick', () => {
      const { onSelectToggle, onClick, trigger } = renderChip({ tapToSelect: true })
      press(trigger, 'touch')
      fireEvent.click(trigger)
      expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(event)
      expect(onClick).not.toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it.each(['mouse', 'pen'])('a %s click after a tap still opens the popover', (pointerType) => {
      const { onSelectToggle, onClick, trigger } = renderChip({ tapToSelect: true })
      press(trigger, 'touch')
      press(trigger, pointerType)
      fireEvent.click(trigger)
      expect(onSelectToggle).not.toHaveBeenCalled()
      expect(onClick).toHaveBeenCalledOnce()
      expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
    })

    it.each([
      ['a tap', (trigger: HTMLElement) => fireEvent.click(trigger)],
      ['a cancelled touch', (trigger: HTMLElement) => fireEvent.pointerCancel(trigger)],
    ])('a click with no press of its own after %s opens the popover', (_, finish) => {
      const { onSelectToggle, onClick, trigger } = renderChip({ tapToSelect: true })
      fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
      finish(trigger)
      onSelectToggle.mockClear()
      fireEvent.click(trigger)
      expect(onSelectToggle).not.toHaveBeenCalled()
      expect(onClick).toHaveBeenCalledOnce()
      expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
    })

    it('a click with no press of its own after a long press opens the popover', () => {
      vi.useFakeTimers(TIMERS)
      const { onSelectToggle, trigger } = renderChip({ tapToSelect: true })
      fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
      act(() => vi.advanceTimersByTime(500))
      fireEvent.pointerUp(trigger, { pointerType: 'touch' })
      expect(onSelectToggle).toHaveBeenCalledOnce()
      act(() => vi.advanceTimersByTime(5000))
      fireEvent.click(trigger)
      expect(onSelectToggle).toHaveBeenCalledOnce()
      expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
    })

    it.each([
      [499, 1],
      [500, 0],
    ])('a click %ims after the finger lifts toggles %i times', (wait, toggles) => {
      vi.useFakeTimers(TIMERS)
      const { onSelectToggle, trigger } = renderChip({ tapToSelect: true })
      press(trigger, 'touch')
      act(() => vi.advanceTimersByTime(wait))
      fireEvent.click(trigger)
      expect(onSelectToggle).toHaveBeenCalledTimes(toggles)
      expect(screen.queryAllByRole('dialog')).toHaveLength(1 - toggles)
    })

    it('a tap on a chip whose popover is open closes it and selects nothing', () => {
      const { onSelectToggle, trigger } = renderChip({ tapToSelect: true })
      fireEvent.click(trigger)
      expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
      press(trigger, 'touch')
      fireEvent.click(trigger)
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(onSelectToggle).not.toHaveBeenCalled()
    })

    it('Enter after a tap still opens the popover', async () => {
      const { onSelectToggle, onClick, trigger } = renderChip({ tapToSelect: true })
      press(trigger, 'touch')
      trigger.focus()
      await userEvent.keyboard('{Enter}')
      expect(onSelectToggle).not.toHaveBeenCalled()
      expect(onClick).toHaveBeenCalledOnce()
      expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
    })

    it.each([
      ['without the prop', {}],
      ['without onSelectToggle', { tapToSelect: true, wired: false }],
    ])('a tap opens the popover %s', (_, props) => {
      const { onSelectToggle, onClick, trigger } = renderChip(props)
      press(trigger, 'touch')
      fireEvent.click(trigger)
      expect(onSelectToggle).not.toHaveBeenCalled()
      expect(onClick).toHaveBeenCalledOnce()
      expect(screen.getByRole('dialog', { name: 'Team standup' })).toBeInTheDocument()
    })

    it('a long press toggles once: the click that ends it is not a second tap', () => {
      vi.useFakeTimers(TIMERS)
      const { onSelectToggle, trigger } = renderChip({ tapToSelect: true })
      fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
      act(() => vi.advanceTimersByTime(500))
      fireEvent.pointerUp(trigger, { pointerType: 'touch' })
      fireEvent.click(trigger)
      expect(onSelectToggle).toHaveBeenCalledOnce()
    })
  })

  // #280: the press selected, so the view mounted its selection toolbar and shifted the grid; the
  // release's click then hit-tested onto the event that had moved under the finger.
  it('the click ending a long-press opens nothing, even when it lands on another element', () => {
    vi.useFakeTimers(TIMERS)
    const onClick = vi.fn()
    const onOtherClick = vi.fn()
    render(
      <>
        <CalendarEventChip event={event} style={style} onSelectToggle={vi.fn()} />
        <CalendarEventChip
          event={{ ...event, id: 'e2', title: 'Work' }}
          style={style}
          onClick={onClick}
        />
        <button type="button" onClick={onOtherClick}>
          Other
        </button>
      </>,
    )
    const trigger = screen.getByRole('button', { name: /team standup/i })
    const work = screen.getByRole('button', { name: /^work/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    fireEvent.pointerUp(work, { pointerType: 'touch' })
    expect(fireEvent.click(work)).toBe(false)
    expect(onClick).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
    // One click only: the next tap on the same element opens its popover.
    fireEvent.pointerDown(work, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerUp(work, { pointerType: 'touch' })
    fireEvent.click(work)
    expect(onClick).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: 'Work' })).toBeInTheDocument()
    // A long press whose click never came expires shortly after the release.
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(1000))
    fireEvent.click(screen.getByRole('button', { name: 'Other' }))
    expect(onOtherClick).toHaveBeenCalledOnce()
  })

  it('an unmount after a long-press disarms its click guard', () => {
    vi.useFakeTimers(TIMERS)
    const onClick = vi.fn()
    const { unmount } = render(
      <CalendarEventChip event={event} style={style} onSelectToggle={vi.fn()} />,
    )
    fireEvent.pointerDown(screen.getByRole('button', { name: /team standup/i }), {
      pointerType: 'touch',
    })
    act(() => vi.advanceTimersByTime(500))
    unmount()
    render(<CalendarEventChip event={event} style={style} onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: /team standup/i }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('a long-press that leaves no click behind does not swallow the next tap', () => {
    vi.useFakeTimers(TIMERS)
    const onClick = vi.fn()
    render(
      <CalendarEventChip event={event} style={style} onClick={onClick} onSelectToggle={vi.fn()} />,
    )
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    // No click followed (e.g. the browser dropped it); the next press resets the guard.
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    fireEvent.click(trigger)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('a key press after an unclicked long-press is not swallowed', () => {
    vi.useFakeTimers(TIMERS)
    render(<CalendarEventChip event={event} style={style} onSelectToggle={vi.fn()} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(fireEvent.click(trigger)).toBe(true)
  })

  it('8px of finger wobble still long-presses', () => {
    vi.useFakeTimers(TIMERS)
    const onSelectToggle = vi.fn()
    render(<CalendarEventChip event={event} style={style} onSelectToggle={onSelectToggle} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerMove(trigger, { pointerType: 'touch', clientX: 10, clientY: 18 })
    act(() => vi.advanceTimersByTime(500))
    expect(onSelectToggle).toHaveBeenCalledTimes(1)
  })

  it('a touch that moves past the slop, lifts or is cancelled before 500ms does not toggle', () => {
    vi.useFakeTimers(TIMERS)
    const onSelectToggle = vi.fn()
    render(<CalendarEventChip event={event} style={style} onSelectToggle={onSelectToggle} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerMove(trigger, { pointerType: 'touch', clientX: 11, clientY: 11 })
    fireEvent.pointerMove(trigger, { pointerType: 'touch', clientX: 10, clientY: 20 })
    act(() => vi.advanceTimersByTime(600))
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(600))
    fireEvent.pointerDown(trigger, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerCancel(trigger, { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(600))
    expect(onSelectToggle).not.toHaveBeenCalled()
    // A plain contextmenu (no long press) is left alone.
    expect(fireEvent.contextMenu(trigger)).toBe(true)
  })

  it('a held mouse press never toggles, and no long-press runs without onSelectToggle', () => {
    vi.useFakeTimers(TIMERS)
    const onSelectToggle = vi.fn()
    const { rerender } = render(
      <CalendarEventChip event={event} style={style} onSelectToggle={onSelectToggle} />,
    )
    fireEvent.pointerDown(screen.getByRole('button', { name: /team standup/i }), {
      pointerType: 'mouse',
    })
    act(() => vi.advanceTimersByTime(600))
    expect(onSelectToggle).not.toHaveBeenCalled()
    rerender(<CalendarEventChip event={event} style={style} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    fireEvent.pointerDown(trigger, { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(600))
    fireEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('a locked chip can still be long-pressed into the selection', () => {
    vi.useFakeTimers(TIMERS)
    const onSelectToggle = vi.fn()
    const locked = { ...event, locked: true }
    render(<CalendarEventChip event={locked} style={style} onSelectToggle={onSelectToggle} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: /team standup/i }), {
      pointerType: 'touch',
    })
    act(() => vi.advanceTimersByTime(500))
    expect(onSelectToggle).toHaveBeenCalledExactlyOnceWith(locked)
  })

  it('an unmount mid-press clears the long-press timer', () => {
    vi.useFakeTimers(TIMERS)
    const onSelectToggle = vi.fn()
    const { unmount } = render(
      <CalendarEventChip event={event} style={style} onSelectToggle={onSelectToggle} />,
    )
    fireEvent.pointerDown(screen.getByRole('button', { name: /team standup/i }), {
      pointerType: 'touch',
    })
    unmount()
    vi.advanceTimersByTime(600)
    expect(onSelectToggle).not.toHaveBeenCalled()
  })
})

// #268: a packed week stays readable. Media-query and hover behaviour is class-level here
// (happy-dom has no layout or media); `tests/e2e/calendar-a11y.spec.ts` reads it in a browser.
describe('dense calendar chips (#268)', () => {
  const COARSE = '[@media(pointer:coarse)]'
  const FINE = '[@media(pointer:fine)]'
  const quarter: CalendarEvent = {
    id: 'q',
    title: 'Stretch',
    start: '2026-05-04T07:00:00',
    end: '2026-05-04T07:15:00',
  }
  const gridStyle: React.CSSProperties = { ...style, height: '1.7857%' }
  const trigger = (name: RegExp = /^stretch/i): HTMLElement => screen.getByRole('button', { name })
  /** Chip width from which an N-button cluster shows: its 24px boxes plus 56px of title. */
  const ROOM = { 1: 80, 2: 104, 3: 128, 4: 152 } as const
  /** Narrower than the cluster's room, inside a container. With no container it never matches. */
  const narrow = (buttons: keyof typeof ROOM): string =>
    `[@container(max-width:${ROOM[buttons] - 0.02}px)]`
  const allHandlers = {
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onToggleComplete: vi.fn(),
    onToggleLock: vi.fn(),
  }

  describe('one-line short chips', () => {
    it('an event under 30 minutes puts its title and start time on one line', () => {
      render(<CalendarEventChip event={quarter} style={gridStyle} />)
      const title = screen.getByText('Stretch')
      const time = screen.getByText('7:00')
      const row = title.parentElement!
      // The time sits in its whole-or-gone box (#345), a row item.
      expect(time.parentElement!.parentElement).toBe(row)
      expect(row).not.toBe(trigger())
      expect(row).toHaveClass('flex', 'items-baseline')
      expect(row).not.toHaveClass('flex-col')
      expect(title.compareDocumentPosition(time) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    // #287: on a phone week column the time took the whole row and was cut mid-glyph ("1:0(").
    // #337: the time kept its room while the title collapsed to "N… 10:00"; the title comes first.
    it('the title wins: the time joins its line only beside the whole title, else wraps away', () => {
      render(<CalendarEventChip event={quarter} style={gridStyle} />)
      const title = screen.getByText('Stretch')
      const time = screen.getByText('7:00')
      const row = title.parentElement!
      // One line tall and clipping, so an item that wraps lands on a line nobody sees.
      expect(row).toHaveClass('flex-wrap', 'h-[1lh]', 'overflow-hidden')
      // The title's flex basis is its whole text (no claim basis, no grow), so the time wraps
      // away unless the whole title fits beside it; alone on its line the title shrinks and
      // ellipsizes.
      expect(title).toHaveClass('min-w-0', 'truncate')
      expect(title).not.toHaveClass('grow', 'max-w-max', 'shrink-0')
      expect(title.className).not.toMatch(/(^|\s)basis-/)
      // The time never shrinks or ellipsizes: it fits whole beside the title or wraps away, also
      // inside its one-line box once the row has a second line (#345).
      expect(time).toHaveClass('inline-block', 'whitespace-nowrap')
      expect(time.parentElement).toHaveClass('h-[1lh]', 'overflow-hidden', 'text-[9px]')
      expect(time).not.toHaveClass('truncate')
    })

    it('a wrapped-away time is named once, by the range (#604): the visible start is aria-hidden', () => {
      render(<CalendarEventChip event={quarter} style={gridStyle} />)
      const time = screen.getByText('7:00')
      expect(time).toHaveAttribute('aria-hidden', 'true')
      expect(time).not.toHaveClass('hidden')
      expect(trigger()).toHaveAccessibleName(/^Stretch\s*,\s*7:00–7:15 AM\s*,\s*Monday, May 4$/)
    })

    it('a one-line chip has no vertical padding and a line height that fits 14px', () => {
      render(<CalendarEventChip event={quarter} style={gridStyle} />)
      const row = screen.getByText('Stretch').parentElement!
      expect(row).toHaveClass('leading-tight')
      expect(trigger()).not.toHaveClass('py-0.5')
      expect(trigger().className).not.toMatch(/\bp[ty]?-/)
    })

    it('a 30-minute event keeps the title and time on separate lines', () => {
      render(<CalendarEventChip event={event} style={style} />)
      expect(screen.getByText('Team standup').parentElement).toBe(trigger(/^team standup/i))
      const time = screen.getByText('9:00')
      const line = time.parentElement!
      expect(line.parentElement).toBe(trigger(/^team standup/i))
      // #287: in a narrow column its time shows whole or not at all, never cut: a zero-width
      // first item (::before, a line tall) lets the time wrap onto a clipped second line.
      expect(line).toHaveClass('flex', 'flex-wrap', 'h-[1lh]', 'overflow-hidden')
      expect(line).toHaveClass("before:content-['']", 'before:h-full', 'before:w-0')
      expect(time).toHaveClass('shrink-0', 'whitespace-nowrap')
      expect(time).not.toHaveClass('truncate')
    })

    it('strikes through a completed one-line title', () => {
      render(<CalendarEventChip event={{ ...quarter, completed: true }} style={gridStyle} />)
      expect(screen.getByText('Stretch')).toHaveClass('line-through')
    })

    // #350: a long event clipped by a fixed window is drawn short; its layout follows the drawn span.
    it('a long event drawn clipped under 30 minutes is one line too', () => {
      render(
        <ChipDrawnMinutesContext.Provider value={20}>
          <CalendarEventChip
            event={{ ...quarter, title: 'Hill run', end: '2026-05-04T09:00:00' }}
            style={gridStyle}
          />
        </ChipDrawnMinutesContext.Provider>,
      )
      expect(screen.getByText('Hill run').parentElement).toBe(
        screen.getByText('7:00').parentElement!.parentElement,
      )
    })

    it('a long event drawn clipped to 30 minutes or more keeps the tall layout', () => {
      render(
        <ChipDrawnMinutesContext.Provider value={30}>
          <CalendarEventChip
            event={{ ...quarter, title: 'Hill run', end: '2026-05-04T09:00:00' }}
            style={gridStyle}
          />
        </ChipDrawnMinutesContext.Provider>,
      )
      expect(screen.getByText('Hill run').parentElement).toBe(trigger(/^hill run/i))
    })

    it.each([NaN, Infinity])(
      'ignores a non-finite drawn span (%s) and uses the duration',
      (value) => {
        render(
          <ChipDrawnMinutesContext.Provider value={value}>
            <CalendarEventChip
              event={{ ...quarter, title: 'Hill run', end: '2026-05-04T09:00:00' }}
              style={gridStyle}
            />
          </ChipDrawnMinutesContext.Provider>,
        )
        expect(screen.getByText('Hill run').parentElement).toBe(trigger(/^hill run/i))
      },
    )

    it('a chip outside a clipped span adds nothing to its style', () => {
      const { container } = render(<CalendarEventChip event={quarter} style={gridStyle} />)
      expect((container.firstChild as HTMLElement).getAttribute('style')).not.toMatch(/drawn/)
    })

    it('a 5-minute event is one line too', () => {
      render(
        <CalendarEventChip
          event={{ ...quarter, title: 'Water', end: '2026-05-04T07:05:00' }}
          style={gridStyle}
        />,
      )
      expect(screen.getByText('Water').parentElement).toBe(
        screen.getByText('7:00').parentElement!.parentElement,
      )
    })

    it('an expanded short chip shows the time range on the same line', () => {
      render(<CalendarEventChip event={quarter} style={gridStyle} expanded />)
      const title = screen.getByText('Stretch')
      expect(screen.getByText('7:00–7:15 AM').parentElement!.parentElement).toBe(
        title.parentElement,
      )
      expect(title.parentElement).not.toBe(trigger())
      expect(screen.queryByText('7:00')).not.toBeInTheDocument()
    })

    it('keeps the accessible name: title, then the time range, then state', () => {
      render(<CalendarEventChip event={{ ...quarter, locked: true }} style={gridStyle} selected />)
      expect(trigger()).toHaveAccessibleName(
        /^Stretch\s*,\s*7:00–7:15 AM\s*,\s*Monday, May 4\s*,\s*locked\s*,\s*selected$/,
      )
    })

    // A one-line chip is never wide enough for the cluster beside its title and time: on hover
    // the cluster covered the label, so one click meant to open the event deleted it instead.
    it('renders no cluster and reserves no room for one; actions go through the popover', async () => {
      render(
        <CalendarEventChip
          event={{ ...quarter, completable: true }}
          style={gridStyle}
          {...allHandlers}
        />,
      )
      expect(screen.queryByRole('button', { name: 'Quick edit' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Quick delete' })).toBeNull()
      expect(screen.queryByRole('checkbox', { name: 'Mark complete' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Lock event' })).toBeNull()
      expect(screen.getByText('Stretch').parentElement!.className).not.toContain('pr-')
      await userEvent.click(trigger())
      const dialog = screen.getByRole('dialog', { name: 'Stretch' })
      for (const name of ['Mark complete', 'Lock event', 'Edit', 'Delete']) {
        expect(within(dialog).getByRole('button', { name })).toBeInTheDocument()
      }
    })

    it('a locked one-line chip shows its resting lock wherever its icon fits beside the title', () => {
      const { container } = render(
        <CalendarEventChip
          event={{ ...quarter, locked: true }}
          style={gridStyle}
          {...allHandlers}
        />,
      )
      expect(screen.queryByRole('button', { name: 'Unlock event' })).toBeNull()
      const indicator = container.querySelector('span[aria-hidden="true"].pointer-events-none')!
      expect(indicator).toHaveClass('flex')
      // Only a chip too narrow for the 12px icon hides it (#289), or one where the title has
      // room for its claim but not beside the lock, which gives way (#297).
      const hides = indicator.className.split(' ').filter((c) => c.includes('hidden'))
      expect(hides).toEqual([
        '[@container(max-width:5.98px)]:!hidden',
        '[@container(not_(max-width:calc(2.15em_-_4.02px)))_and_(max-width:calc(2.15em_+_1rem_-_0.02px))]:!hidden',
      ])
      const row = screen.getByText('Stretch').parentElement!
      expect(row).toHaveClass('pr-4')
      expect(row.className).not.toContain('pr-6')
    })

    it('a one-line chip is not in a grid: no start time, title only', () => {
      render(<CalendarEventChip event={quarter} style={{ position: 'static' }} />)
      expect(screen.queryByText('7:00')).not.toBeInTheDocument()
      expect(screen.getByText('Stretch')).toBeInTheDocument()
    })
  })

  it('a tall chip starts its content at the top', () => {
    render(<CalendarEventChip event={event} style={{ ...style, height: '40%' }} />)
    expect(trigger(/^team standup/i)).toHaveClass('flex', 'flex-col', 'justify-start')
  })

  describe('cluster room', () => {
    // A size container shrinks to its padding without a definite width (8px, not 77px), so a
    // standalone chip positioned by `left` only would collapse. The container is opt-in: a
    // consumer that sizes its chips (WeekCalendarView) passes it through `className`.
    it('the chip root is not a size container on its own', () => {
      const { container } = render(<CalendarEventChip event={event} style={style} />)
      const root = container.firstElementChild as HTMLElement
      expect(root.className).not.toContain('container-type')
      expect(root.style.containerType).toBe('')
    })

    it('a container passed through className lands on the root', () => {
      const { container } = render(
        <CalendarEventChip event={event} style={style} className="[container-type:inline-size]" />,
      )
      expect(container.firstElementChild).toHaveClass('[container-type:inline-size]')
    })

    it.each([
      [1, { onEdit: vi.fn() }, 'pr-6'],
      [2, { onEdit: vi.fn(), onDelete: vi.fn() }, 'pr-12'],
      [3, { onEdit: vi.fn(), onDelete: vi.fn(), onToggleComplete: vi.fn() }, 'pr-[72px]'],
      [4, allHandlers, 'pr-24'],
    ] as const)(
      'a %i-button cluster and its title reserve show only on a chip wide enough for both',
      (buttons, handlers, reserve) => {
        render(
          <CalendarEventChip event={{ ...event, completable: true }} style={style} {...handlers} />,
        )
        const cluster = screen.getByRole('button', { name: 'Quick edit' }).parentElement!
        // With no container ancestor the max-width hides never match: as on main, `sm:flex`.
        expect(cluster).toHaveClass(
          'hidden',
          'sm:flex',
          `${narrow(buttons)}:hidden`,
          `${COARSE}:hidden`,
        )
        expect(cluster.className).not.toContain('min-width')
        const title = screen.getByText('Team standup')
        expect(title).toHaveClass(
          `sm:${FINE}:group-hover:${reserve}`,
          `sm:${FINE}:group-focus-within:${reserve}`,
          // Too narrow for the cluster, the title keeps its at-rest room (none, unlocked).
          `sm:${FINE}:${narrow(buttons)}:group-hover:pr-0`,
          `sm:${FINE}:${narrow(buttons)}:group-focus-within:pr-0`,
        )
        expect(title.className).not.toContain('min-width')
      },
    )
  })

  describe('cluster at rest on a fine pointer', () => {
    it('reserves no title room at rest for an unlocked chip', () => {
      render(
        <CalendarEventChip
          event={{ ...event, completable: true }}
          style={style}
          onToggleComplete={vi.fn()}
          onToggleLock={vi.fn()}
        />,
      )
      const title = screen.getByText('Team standup')
      expect(title.className).not.toMatch(/(^|\s)(sm:)?pr-(4|6|12)(\s|$)/)
      expect(title).toHaveClass(
        `sm:${FINE}:group-hover:pr-12`,
        `sm:${FINE}:group-focus-within:pr-12`,
      )
    })

    it('reserves the 24px lock at rest for a locked chip with the lock wired', () => {
      render(
        <CalendarEventChip
          event={{ ...event, locked: true }}
          style={style}
          onToggleLock={vi.fn()}
        />,
      )
      const title = screen.getByText('Team standup')
      // Below the cluster's width, the 16px resting lock shows instead, hovered or not.
      expect(title).toHaveClass(
        'pr-4',
        'sm:pr-6',
        `${narrow(1)}:pr-4`,
        `sm:${FINE}:${narrow(1)}:group-hover:pr-4`,
        `sm:${FINE}:${narrow(1)}:group-focus-within:pr-4`,
      )
      expect(title.className).not.toContain(`${narrow(1)}:group-hover:pr-0`)
    })

    it('a locked chip without onToggleLock shows the resting lock at every width', () => {
      const { container } = render(
        <CalendarEventChip event={{ ...event, locked: true }} style={style} />,
      )
      const indicator = container.querySelector('span[aria-hidden="true"].pointer-events-none')!
      expect(indicator).toHaveClass('flex')
      expect(indicator).not.toHaveClass('sm:hidden')
      expect(indicator).not.toHaveClass('hidden')
      expect(screen.getByText('Team standup')).toHaveClass('pr-4')
      expect(screen.getByText('Team standup')).not.toHaveClass('sm:pr-6')
    })
  })

  describe('coarse pointers', () => {
    const completable = { ...event, completable: true }

    it('scopes the hover / focus reserve to fine pointers, where the cluster shows', () => {
      // A tablet keeps hover / focus-within sticky after a tap, but a coarse pointer never shows
      // the cluster, so an unscoped sm:group-hover:pr-24 would only cut the title short there.
      render(<CalendarEventChip event={completable} style={style} {...allHandlers} selected />)
      const title = screen.getByText('Team standup')
      expect(title.className).not.toMatch(/(^|\s)sm:group-(hover|focus-within):pr-/)
      expect(title).toHaveClass(`sm:${FINE}:group-hover:pr-24`)
    })

    // A selected chip's 44px cluster used to hang out of a short chip over its neighbours, so a
    // tap meant for the next chip toggled this one's lock or complete (the #233 failure). Touch
    // reaches both through the popover instead.
    it('never renders the cluster, selected or not', () => {
      const { rerender } = render(
        <CalendarEventChip event={completable} style={style} {...allHandlers} />,
      )
      const cluster = (): HTMLElement => screen.getByRole('checkbox').parentElement!
      expect(cluster()).toHaveClass(`${COARSE}:hidden`)
      rerender(<CalendarEventChip event={completable} style={style} {...allHandlers} selected />)
      expect(cluster()).toHaveClass(`${COARSE}:hidden`)
      expect(cluster().className).not.toContain(`${COARSE}:flex`)
    })

    it('a selected chip keeps everything inside its root and reserves no touch room', () => {
      const { container } = render(
        <CalendarEventChip event={completable} style={style} {...allHandlers} selected />,
      )
      const root = container.firstElementChild as HTMLElement
      expect(root).toHaveClass('overflow-hidden')
      expect(root.className).not.toContain(`${COARSE}:overflow-visible`)
      expect(root.className).not.toContain(`${COARSE}:!z-50`)
      expect(screen.getByText('Team standup').className).not.toContain(`${COARSE}:pr-`)
      for (const btn of [
        screen.getByRole('checkbox', { name: 'Mark complete' }),
        screen.getByRole('button', { name: 'Lock event' }),
      ]) {
        expect(btn.className).not.toContain(COARSE)
      }
    })

    it('a locked chip without the lock wired keeps its resting lock on a hovered coarse chip', () => {
      // The resting lock steps aside for the revealed cluster, which only a fine pointer shows; a
      // tablet's sticky hover must not hide it.
      const { container } = render(
        <CalendarEventChip event={{ ...event, locked: true }} style={style} onEdit={vi.fn()} />,
      )
      const indicator = container.querySelector('span[aria-hidden="true"].pointer-events-none')!
      expect(indicator).toHaveClass(
        `sm:${FINE}:group-hover:hidden`,
        `sm:${FINE}:group-focus-within:hidden`,
        // Too narrow for the cluster, nothing covers the corner, so the lock stays.
        `sm:${FINE}:${narrow(1)}:group-hover:flex`,
        `sm:${FINE}:${narrow(1)}:group-focus-within:flex`,
      )
      expect(indicator.className).not.toMatch(/(^|\s)sm:group-(hover|focus-within):hidden/)
    })

    it('keeps the resting lock on a selected locked chip', () => {
      const { container } = render(
        <CalendarEventChip
          event={{ ...completable, locked: true }}
          style={style}
          onToggleComplete={vi.fn()}
          selected
        />,
      )
      const indicator = container.querySelector('span[aria-hidden="true"].pointer-events-none')!
      expect(indicator.className).not.toContain(`${COARSE}:hidden`)
    })

    it('the popover complete and lock actions are at least 44px tall', async () => {
      render(<CalendarEventChip event={completable} style={style} {...allHandlers} />)
      await userEvent.click(trigger(/^team standup/i))
      const dialog = screen.getByRole('dialog', { name: 'Team standup' })
      for (const name of ['Mark complete', 'Lock event']) {
        expect(within(dialog).getByRole('button', { name })).toHaveClass(`${COARSE}:min-h-11`)
      }
    })
  })
})

describe('text-less narrow chips (#289)', () => {
  /** A size container query reads the chip's content box: the title's own width. */
  const below = (px: number): string => `[@container(max-width:${px - 0.02}px)]`
  /**
   * The title's claim (#287): a first letter and an ellipsis, 2.15em of the chip's text, less the 4px
   * the trigger reaches into the side padding under it (#297); a locked chip's lock gives way.
   */
  const TEXTLESS = '[@container(max-width:calc(2.15em_-_4.02px))]:sr-only'
  const gridStyle: React.CSSProperties = { ...style, height: '12%' }
  const tall: CalendarEvent = { ...event, end: '2026-05-04T10:00:00', location: 'Room 4' }
  const short: CalendarEvent = { ...event, end: '2026-05-04T09:15:00' }

  it('a chip too narrow for its title claim clips every visible text line away', () => {
    render(<CalendarEventChip event={tall} style={gridStyle} />)
    const trigger = screen.getByRole('button', { name: /^team standup/i })
    for (const line of [
      screen.getByText('Team standup'),
      screen.getByText('9:00').parentElement!,
      screen.getByText('Room 4'),
    ]) {
      expect(line).toHaveClass(TEXTLESS)
      expect(line.parentElement).toBe(trigger)
    }
    // The trigger stays full size: a colour block that still takes taps and draws the ring.
    expect(trigger.className).not.toContain('sr-only')
  })

  it('clips the one-line row of a short chip as a whole', () => {
    render(<CalendarEventChip event={short} style={gridStyle} />)
    const row = screen.getByText('Team standup').parentElement!
    expect(row).toContainElement(screen.getByText('9:00'))
    expect(row).toHaveClass(TEXTLESS)
  })

  it('clips an expanded chip description too', () => {
    render(
      <CalendarEventChip
        event={{ ...tall, description: 'Agenda in doc' }}
        style={gridStyle}
        expanded
      />,
    )
    expect(screen.getByText('Agenda in doc')).toHaveClass(TEXTLESS)
    expect(screen.getByText('9:00–10:00 AM').parentElement).toHaveClass(TEXTLESS)
  })

  it('a locked chip goes text-less where an unlocked one does: its lock gives way first', () => {
    render(
      <CalendarEventChip
        event={{ ...tall, locked: true }}
        style={gridStyle}
        onToggleLock={vi.fn()}
      />,
    )
    expect(screen.getByText('Team standup')).toHaveClass(TEXTLESS)
    expect(screen.getByText('9:00').parentElement).toHaveClass(TEXTLESS)
  })

  it('keeps the text in the accessible name: clipped, never display:none or aria-hidden', () => {
    render(<CalendarEventChip event={tall} style={gridStyle} />)
    const trigger = screen.getByRole('button', { name: /^team standup/i })
    expect(trigger).toHaveAccessibleName('Team standup Room 4 , 9:00–10:00 AM , Monday, May 4')
    for (const el of trigger.querySelectorAll('*')) {
      expect(el.className).not.toMatch(/@container\(max-width:[\d.]+px\)\]:(hidden|invisible)/)
    }
    expect(trigger).not.toHaveAttribute('aria-label')
  })

  it('the resting lock hides only where its 12px icon would be cut (chip under 14px)', () => {
    const { container } = render(
      <CalendarEventChip
        event={{ ...tall, locked: true }}
        style={gridStyle}
        onToggleLock={vi.fn()}
      />,
    )
    const indicator = container.querySelector('span[aria-hidden="true"].pointer-events-none')!
    // 14px chip less its 8px of side padding: a 6px content box. Important, so it outranks the
    // indicator's other display variants whatever order Tailwind emits them in.
    expect(indicator).toHaveClass(`${below(6)}:!hidden`)
  })
})

describe('CalendarEventChip focus return (#452)', () => {
  /** Every box at `rect`: happy-dom lays nothing out, and its viewport is 1024x768. */
  function placeAt(rect: DOMRect): void {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(rect)
  }
  const ON_SCREEN = new DOMRect(10, 100, 100, 28)

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('Escape hands focus back to the trigger without scrolling the page (#452)', async () => {
    placeAt(ON_SCREEN)
    render(<CalendarEventChip event={event} style={style} />)
    const trigger = screen.getByRole('button', { name: /team standup/i })
    await userEvent.click(trigger)
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await vi.waitFor(() => expect(trigger).toHaveFocus())
    expect(focus.mock.contexts).toContain(trigger)
    for (const args of focus.mock.calls) expect(args).toEqual([{ preventScroll: true }])
  })

  it.each([
    ['above', new DOMRect(10, -500, 100, 28)],
    ['below', new DOMRect(10, 900, 100, 28)],
    ['left of', new DOMRect(-300, 100, 100, 28)],
    ['right of', new DOMRect(1100, 100, 100, 28)],
  ])(
    'a trigger wholly %s the viewport is scrolled into view as it takes focus',
    async (_, rect) => {
      render(<CalendarEventChip event={event} style={style} />)
      const trigger = screen.getByRole('button', { name: /team standup/i })
      await userEvent.click(trigger)
      placeAt(rect)
      const focus = vi.spyOn(HTMLElement.prototype, 'focus')
      await userEvent.keyboard('{Escape}')
      await vi.waitFor(() => expect(trigger).toHaveFocus())
      expect(focus.mock.contexts).toContain(trigger)
      for (const args of focus.mock.calls) expect(args).toEqual([{ preventScroll: false }])
    },
  )

  it('a click outside closes the popover and leaves focus where it went (#452)', async () => {
    render(
      <>
        <CalendarEventChip event={event} style={style} />
        <button type="button">Elsewhere</button>
      </>,
    )
    const trigger = screen.getByRole('button', { name: /team standup/i })
    await userEvent.click(trigger)
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    await userEvent.click(elsewhere)
    expect(screen.queryByRole('dialog')).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(focus.mock.contexts).not.toContain(trigger)
    expect(elsewhere).toHaveFocus()
  })

  it('after a close by a click outside, the next Escape still hands focus back', async () => {
    placeAt(ON_SCREEN)
    render(
      <>
        <CalendarEventChip event={event} style={style} />
        <button type="button">Elsewhere</button>
      </>,
    )
    const trigger = screen.getByRole('button', { name: /team standup/i })
    await userEvent.click(trigger)
    await userEvent.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await userEvent.click(trigger)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await vi.waitFor(() => expect(trigger).toHaveFocus())
    expect(focus.mock.contexts).toContain(trigger)
  })

  // #463: the hand-back runs on a timer after the popover unmounts. A press on another chip
  // before it fires opens that chip's popover; taking focus back then landed outside it and
  // dismissed it.
  it('a press on another chip before the hand-back keeps that chip open and focused', async () => {
    placeAt(ON_SCREEN)
    render(
      <>
        <CalendarEventChip event={event} style={style} />
        <CalendarEventChip event={{ ...event, id: 'e2', title: 'Retro' }} style={style} />
      </>,
    )
    const first = screen.getByRole('button', { name: /team standup/i })
    const second = screen.getByRole('button', { name: /retro/i })
    await userEvent.click(first)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    // The second press lands in the same task as the close, before the hand-back's timer.
    second.focus()
    fireEvent.click(second)
    expect(screen.getByRole('dialog', { name: 'Retro' })).toBeInTheDocument()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(screen.getByRole('dialog', { name: 'Retro' })).toBeInTheDocument()
    expect(first).not.toHaveFocus()
  })
})

describe('lockedLabel', () => {
  const locked = { ...event, locked: true }

  it('says "locked" in the trigger name by default', () => {
    render(<CalendarEventChip event={locked} style={style} />)
    expect(screen.getByRole('button', { name: /, locked$/ })).toBeInTheDocument()
  })

  it('replaces the word, on a locked event only', () => {
    const { rerender } = render(
      <CalendarEventChip event={locked} style={style} lockedLabel="fixed" />,
    )
    expect(screen.getByRole('button', { name: /, fixed$/ })).toBeInTheDocument()
    rerender(<CalendarEventChip event={event} style={style} lockedLabel="fixed" />)
    expect(screen.queryByRole('button', { name: /fixed|locked/ })).not.toBeInTheDocument()
  })
})
