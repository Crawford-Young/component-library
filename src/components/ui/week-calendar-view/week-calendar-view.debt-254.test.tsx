import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// #254 follow-ups from the #253 re-review. Tests run in America/New_York (vitest.config.ts).
const WED = '2026-05-06'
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

afterEach(() => {
  vi.useRealTimers()
})

describe('a single move reports instants like a group move', () => {
  it('emits toISOString() for start and end', () => {
    const onEventMove = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-04"
        events={[
          { id: 'm', title: 'Night', start: '2026-05-04T01:00:00', end: '2026-05-04T12:00:00' },
        ]}
        onEventMove={onEventMove}
      />,
    )
    const chip = screen.getByRole('button', { name: /night/i })
    fireEvent.pointerDown(chip, { clientY: 602, clientX: 100 })
    fireEvent.pointerMove(chip, { clientY: 0, clientX: 100 })
    fireEvent.pointerUp(chip)
    const moved = onEventMove.mock.calls[0][0] as CalendarEvent
    expect(moved.start).toBe(new Date(2026, 4, 3, 0, 0).toISOString())
    expect(moved.end).toBe(new Date(2026, 4, 3, 11, 0).toISOString())
  })
})

describe('pointercancel from a second pointer', () => {
  const FIRST = { pointerType: 'touch', pointerId: 7, isPrimary: true } as const
  const SECOND = { pointerType: 'touch', pointerId: 8, isPrimary: false } as const

  it('does not drop a held create that belongs to the first finger', () => {
    vi.useFakeTimers({
      toFake: ['Date', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'],
    })
    render(
      <WeekCalendarView defaultWeekStart={WED} events={[]} dayCount={4} onEventCreate={vi.fn()} />,
    )
    fireEvent.pointerDown(cells()[0], { ...FIRST, clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(250))
    expect(ghostCount()).toBe(1)
    fireEvent.pointerCancel(cells()[1], SECOND)
    expect(ghostCount()).toBe(1)
  })

  it('still drops the gesture when the first finger itself is cancelled', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    render(<WeekCalendarView defaultWeekStart={WED} events={[]} onEventCreate={vi.fn()} />)
    fireEvent.pointerDown(cells()[0], { ...FIRST, clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(250))
    expect(ghostCount()).toBe(1)
    fireEvent.pointerCancel(cells()[0], FIRST)
    expect(ghostCount()).toBe(0)
  })
})

describe('Escape clears the selection only for this calendar', () => {
  it('ignores Escape pressed in a field outside the calendar', () => {
    const onChange = vi.fn()
    render(
      <>
        <input aria-label="elsewhere" />
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[EVENT]}
          defaultSelectedEventIds={['e1']}
          onSelectedEventIdsChange={onChange}
          selectionToolbar={() => <span>tools</span>}
        />
      </>,
    )
    fireEvent.keyDown(screen.getByLabelText('elsewhere'), { key: 'Escape' })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.keyDown(screen.getByRole('button', { name: /standup/i }), { key: 'Escape' })
    expect(onChange).toHaveBeenCalledWith([])
  })
})

describe('Ctrl/Cmd+Z restores a deleted event only for this calendar (#615)', () => {
  async function renderAfterDelete(): Promise<void> {
    render(
      <>
        <input aria-label="elsewhere" />
        <WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventDelete={vi.fn()} />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: /standup/i }))
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }))
    expect(screen.queryByRole('button', { name: /standup/i })).not.toBeInTheDocument()
  }

  it('leaves native undo alone in a field outside the calendar', async () => {
    await renderAfterDelete()
    const notAllowed = fireEvent.keyDown(screen.getByLabelText('elsewhere'), {
      key: 'z',
      ctrlKey: true,
    })
    expect(notAllowed).toBe(true)
    expect(screen.queryByRole('button', { name: /standup/i })).not.toBeInTheDocument()
  })

  it('restores on Cmd+Z from body and prevents default', async () => {
    await renderAfterDelete()
    const notPrevented = fireEvent.keyDown(document.body, { key: 'z', metaKey: true })
    expect(notPrevented).toBe(false)
    expect(screen.getByRole('button', { name: /standup/i })).toBeInTheDocument()
  })

  it('restores on Ctrl+Z from inside the calendar', async () => {
    await renderAfterDelete()
    const grid = document.querySelector<HTMLElement>('[data-drag-cell]')!
    fireEvent.keyDown(grid, { key: 'z', ctrlKey: true })
    expect(screen.getByRole('button', { name: /standup/i })).toBeInTheDocument()
  })
})

describe('a mouse chip drag released outside the grid', () => {
  it('ends the pending drag, so a later move over the grid does not engage it', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={vi.fn()} />)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { pointerType: 'mouse', clientX: 100, clientY: 100 })
    fireEvent.pointerUp(document.body, { pointerType: 'mouse' })
    fireEvent.pointerMove(cells()[0], { clientX: 100, clientY: 160 })
    expect(ghostCount()).toBe(0)
  })
})

describe('an engaged mouse chip move released outside the grid', () => {
  it('is cancelled: no ghost, and the next grid click does not commit the move', () => {
    const onEventMove = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={onEventMove} />)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { pointerType: 'mouse', clientX: 100, clientY: 100 })
    fireEvent.pointerMove(cells()[0], { pointerType: 'mouse', clientX: 100, clientY: 160 })
    expect(ghostCount()).toBeGreaterThan(0)
    fireEvent.pointerUp(document.body, { pointerType: 'mouse' })
    expect(ghostCount()).toBe(0)
    fireEvent.pointerDown(cells()[0], { pointerType: 'mouse', clientX: 100, clientY: 300 })
    fireEvent.pointerUp(cells()[0], { pointerType: 'mouse', clientX: 100, clientY: 300 })
    expect(onEventMove).not.toHaveBeenCalled()
  })

  it('is cancelled by a pointercancel outside the grid too', () => {
    const onEventMove = vi.fn()
    render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={onEventMove} />)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { pointerType: 'mouse', clientX: 100, clientY: 100 })
    fireEvent.pointerMove(cells()[0], { pointerType: 'mouse', clientX: 100, clientY: 160 })
    fireEvent.pointerCancel(document.body, { pointerType: 'mouse' })
    expect(ghostCount()).toBe(0)
    fireEvent.pointerUp(cells()[0], { pointerType: 'mouse' })
    expect(onEventMove).not.toHaveBeenCalled()
  })
})

describe('a pointerup dispatched on window itself', () => {
  it('leaves an engaged move alone (window is not a Node)', () => {
    render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={vi.fn()} />)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { pointerType: 'mouse', clientX: 100, clientY: 100 })
    fireEvent.pointerMove(cells()[0], { pointerType: 'mouse', clientX: 100, clientY: 160 })
    fireEvent.pointerUp(window, { pointerType: 'mouse' })
    expect(ghostCount()).toBeGreaterThan(0)
  })
})

describe('a mouse chip resize released outside the grid', () => {
  it('is cancelled: no onEventResize on the next grid release', () => {
    const onEventResize = vi.fn()
    render(
      <WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventResize={onEventResize} />,
    )
    const handle = document.querySelector<HTMLElement>('[data-resize="end"]')
    expect(handle).not.toBeNull()
    fireEvent.pointerDown(handle!, { pointerType: 'mouse', clientX: 100, clientY: 100 })
    fireEvent.pointerMove(cells()[0], { pointerType: 'mouse', clientX: 100, clientY: 200 })
    fireEvent.pointerUp(document.body, { pointerType: 'mouse' })
    fireEvent.pointerUp(cells()[0], { pointerType: 'mouse', clientX: 100, clientY: 200 })
    expect(onEventResize).not.toHaveBeenCalled()
  })
})

describe('a second finger released outside the grid (#617)', () => {
  const FIRST = { pointerType: 'touch', pointerId: 7, isPrimary: true } as const
  const SECOND = { pointerType: 'touch', pointerId: 8, isPrimary: false } as const

  it('leaves the first finger pending chip drag alone, then ends it on its own release', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    render(<WeekCalendarView defaultWeekStart={WED} events={[EVENT]} onEventMove={vi.fn()} />)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { ...FIRST, clientX: 100, clientY: 100 })
    act(() => vi.advanceTimersByTime(250))
    fireEvent.pointerDown(document.body, { ...SECOND, clientX: 5, clientY: 5 })
    fireEvent.pointerUp(document.body, SECOND)
    fireEvent.pointerMove(cells()[0], { ...FIRST, clientX: 100, clientY: 160 })
    expect(ghostCount()).toBeGreaterThan(0)
    fireEvent.pointerUp(document.body, FIRST)
    expect(ghostCount()).toBe(0)
  })
})

describe('Escape / Ctrl+Z scope (#617)', () => {
  it('counts a keydown on documentElement or on window itself as in scope', () => {
    const onChange = vi.fn()
    render(
      <>
        <input aria-label="elsewhere" />
        <WeekCalendarView
          defaultWeekStart={WED}
          events={[EVENT]}
          defaultSelectedEventIds={['e1']}
          onSelectedEventIdsChange={onChange}
          selectionToolbar={() => <span>tools</span>}
        />
      </>,
    )
    fireEvent.keyDown(document.documentElement, { key: 'Escape' })
    expect(onChange).toHaveBeenCalledWith([])
  })

  it('counts a non-Element target (window) as in scope', () => {
    const onChange = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[EVENT]}
        defaultSelectedEventIds={['e1']}
        onSelectedEventIdsChange={onChange}
        selectionToolbar={() => <span>tools</span>}
      />,
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onChange).toHaveBeenCalledWith([])
  })
})

describe('a right-click whose release the menu swallowed', () => {
  const RIGHT = { pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 2 } as const
  const FINGER = { pointerType: 'touch', pointerId: 7, isPrimary: true, button: 0 } as const
  const FAKE: Parameters<typeof vi.useFakeTimers>[0] = { toFake: ['setTimeout', 'clearTimeout'] }

  it.each(['a cell', 'an event'])('on %s leaves touch drags working', (where) => {
    vi.useFakeTimers(FAKE)
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[EVENT]}
        dayCount={4}
        onEventCreate={vi.fn()}
        onEventMove={vi.fn()}
      />,
    )
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(where === 'a cell' ? cells()[0]! : chip, RIGHT)
    expect(ghostCount()).toBe(0)
    fireEvent.pointerDown(cells()[0]!, { ...FINGER, clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(250))
    expect(ghostCount()).toBe(1)
  })

  it('starts neither a create nor a move of its own', () => {
    const onEventMove = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart={WED}
        events={[EVENT]}
        onEventCreate={vi.fn()}
        onEventMove={onEventMove}
      />,
    )
    fireEvent.pointerDown(cells()[0]!, RIGHT)
    fireEvent.pointerMove(cells()[0]!, { ...RIGHT, clientX: 10, clientY: 90 })
    expect(ghostCount()).toBe(0)
    const chip = screen.getByRole('button', { name: /standup/i })
    fireEvent.pointerDown(chip, { ...RIGHT, clientY: 10 })
    fireEvent.pointerMove(chip, { ...RIGHT, clientY: 200 })
    fireEvent.pointerUp(chip, { ...RIGHT, clientY: 200 })
    expect(onEventMove).not.toHaveBeenCalled()
  })
})
