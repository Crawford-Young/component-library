import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from './week-calendar-view'

// #371: under `fixedWindow`, events wholly outside the window are not drawn on the grid. Each day
// with such events gets a marker at the edge they fall past, and the marker's list reaches them
// through the chip's own paths. The week of Sun 3 May 2026; awake 9am-5pm every day, so the
// window is 9am-5pm and both sides of it are sleep: the markers read "N while asleep".
const WINDOW = { hourStart: 9, hourCount: 8 } as const
const AWAKE = Array.from({ length: 7 }, () => ({ wake: 9, sleep: 17 }))

const SWIM: CalendarEvent = {
  id: 'swim',
  title: 'Dawn swim',
  start: '2026-05-04T06:00:00',
  end: '2026-05-04T07:00:00',
}
const STRETCH: CalendarEvent = {
  id: 'stretch',
  title: 'Stretch',
  start: '2026-05-04T07:30:00',
  end: '2026-05-04T08:00:00',
}
const SUPPER: CalendarEvent = {
  id: 'supper',
  title: 'Supper club',
  start: '2026-05-04T18:00:00',
  end: '2026-05-04T19:00:00',
}
const FILM: CalendarEvent = {
  id: 'film',
  title: 'Late film',
  start: '2026-05-05T20:00:00',
  end: '2026-05-05T22:00:00',
}
const SYNC: CalendarEvent = {
  id: 'sync',
  title: 'Crew sync',
  start: '2026-05-04T10:00:00',
  end: '2026-05-04T11:00:00',
}

function renderFixed(
  evts: CalendarEvent[],
  extra: Partial<WeekCalendarViewProps> = {},
): ReturnType<typeof render> {
  return render(
    <WeekCalendarView
      defaultWeekStart="2026-05-04"
      events={evts}
      dayWindows={AWAKE}
      fixedWindow
      {...extra}
    />,
  )
}

/** Text a sighted user reads: the element's text without its sr-only parts. */
function visibleText(el: HTMLElement): string {
  const copy = el.cloneNode(true) as HTMLElement
  for (const hidden of copy.querySelectorAll('.sr-only')) hidden.remove()
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}

function marker(name: string): HTMLElement {
  return screen.getByRole('button', { name })
}

const BEFORE_MON = '2 while asleep before 9am on Monday 4'
const AFTER_MON = '1 while asleep after 5pm on Monday 4'
const AFTER_TUE = '1 while asleep after 5pm on Tuesday 5'

describe('WeekCalendarView sleep-zone markers (#371)', () => {
  it('marks each day with hidden events at the edge they fall past, singular and plural', () => {
    renderFixed([SWIM, STRETCH, SUPPER, FILM, SYNC])
    expect(visibleText(marker(BEFORE_MON))).toBe('2 while asleep')
    expect(visibleText(marker(AFTER_MON))).toBe('1 while asleep')
    expect(visibleText(marker(AFTER_TUE))).toBe('1 while asleep')
    expect(screen.getAllByRole('button', { name: /while asleep/ })).toHaveLength(3)
  })

  it('puts before-wake markers above the hour grid and after-sleep markers below it', () => {
    renderFixed([SWIM, SUPPER])
    const cells = document.querySelectorAll('[data-drag-cell]')
    const first = cells[0]!
    const last = cells[cells.length - 1]!
    const before = marker('1 while asleep before 9am on Monday 4')
    const after = marker(AFTER_MON)
    expect(before.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(after.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy()
  })

  it('names the edge in 24h time with use24h', () => {
    renderFixed([SWIM, SUPPER], { use24h: true })
    marker('1 while asleep before 09:00 on Monday 4')
    marker('1 while asleep after 17:00 on Monday 4')
  })

  it('shows no marker while every event is drawn', () => {
    renderFixed([SYNC])
    expect(screen.queryByRole('button', { name: /while asleep/ })).toBeNull()
  })

  it('shows no marker without fixedWindow: the window grows to draw every event', () => {
    render(
      <WeekCalendarView defaultWeekStart="2026-05-04" events={[SWIM, SUPPER]} dayWindows={AWAKE} />,
    )
    expect(screen.queryByRole('button', { name: /while asleep/ })).toBeNull()
    expect(screen.getByRole('button', { name: /dawn swim/i })).toBeInTheDocument()
  })

  it('shows no marker with sleepEnabled, where the window is the whole day', () => {
    renderFixed([SWIM, SUPPER], { sleepEnabled: true })
    expect(screen.queryByRole('button', { name: /while asleep/ })).toBeNull()
  })

  it('opens a named list of the hidden events in start order, by keyboard too', async () => {
    renderFixed([STRETCH, SWIM, SYNC])
    const button = marker(BEFORE_MON)
    button.focus()
    await userEvent.keyboard('{Enter}')
    const list = screen.getByRole('dialog', { name: 'Monday 4, before 9am' })
    const items = within(list).getAllByRole('listitem')
    expect(items.map((li) => within(li).getByRole('button').textContent)).toEqual([
      expect.stringMatching(/^Dawn swim/),
      expect.stringMatching(/^Stretch/),
    ])
    // The listed chips show their time range, as an expanded chip does.
    expect(within(items[0]!).getByText('6:00–7:00 AM')).toBeInTheDocument()
  })

  it('a listed event opens its own popover and fires onEventClick', async () => {
    const onEventClick = vi.fn()
    renderFixed([SWIM, STRETCH], { onEventClick })
    await userEvent.click(marker(BEFORE_MON))
    const list = screen.getByRole('dialog', { name: 'Monday 4, before 9am' })
    await userEvent.click(within(list).getByRole('button', { name: /dawn swim/i }))
    expect(onEventClick).toHaveBeenCalledWith(SWIM, expect.objectContaining({ source: SWIM }))
    expect(screen.getByRole('dialog', { name: 'Dawn swim' })).toBeInTheDocument()
  })

  it('while a selection exists, a tap on a listed event adds it instead of opening it', async () => {
    const onSelectedEventIdsChange = vi.fn()
    renderFixed([SWIM, STRETCH, SYNC], {
      defaultSelectedEventIds: ['sync'],
      onSelectedEventIdsChange,
    })
    await userEvent.click(marker(BEFORE_MON))
    const list = screen.getByRole('dialog', { name: 'Monday 4, before 9am' })
    const swim = within(list).getByRole('button', { name: /dawn swim/i })
    fireEvent.pointerDown(swim, { pointerType: 'touch' })
    fireEvent.pointerUp(swim, { pointerType: 'touch' })
    fireEvent.click(swim)
    expect(onSelectedEventIdsChange).toHaveBeenCalledExactlyOnceWith(['sync', 'swim'])
    expect(swim).toHaveAccessibleName(/, selected$/)
    expect(screen.queryByRole('dialog', { name: 'Dawn swim' })).not.toBeInTheDocument()
  })

  it('deletes a hidden event through its popover and recounts the marker', async () => {
    const onEventDelete = vi.fn()
    renderFixed([SWIM, STRETCH], { onEventDelete })
    await userEvent.click(marker(BEFORE_MON))
    const list = screen.getByRole('dialog', { name: 'Monday 4, before 9am' })
    await userEvent.click(within(list).getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Dawn swim' })).getByRole('button', {
        name: 'Delete',
      }),
    )
    expect(onEventDelete).toHaveBeenCalledWith(SWIM)
    expect(visibleText(marker('1 while asleep before 9am on Monday 4'))).toBe('1 while asleep')
  })

  it('deleting one of several listed events puts focus on the list, not the page', async () => {
    renderFixed([SWIM, STRETCH], { onEventDelete: vi.fn() })
    await userEvent.click(marker(BEFORE_MON))
    const list = screen.getByRole('dialog', { name: 'Monday 4, before 9am' })
    await userEvent.click(within(list).getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(list).toHaveFocus())
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)
  })

  it('a listed deletion that leaves focus on another chip keeps it there', async () => {
    renderFixed([SWIM, STRETCH], { onEventDelete: vi.fn() })
    await userEvent.click(marker(BEFORE_MON))
    const list = screen.getByRole('dialog', { name: 'Monday 4, before 9am' })
    const [swim, stretch] = within(list).getAllByRole('listitem')
    const stretchChip = within(stretch!).getByRole('button', { name: /stretch/i })
    stretchChip.focus()
    // fireEvent: a click that, unlike a user's, leaves focus where it was.
    fireEvent.click(within(swim!).getByRole('button', { name: 'Quick delete' }))
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)
    expect(stretchChip).toHaveFocus()
  })

  it("deleting a day's last hidden event moves focus to that day's header", async () => {
    renderFixed([SWIM, SYNC], { onEventDelete: vi.fn() })
    await userEvent.click(marker('1 while asleep before 9am on Monday 4'))
    await userEvent.click(screen.getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.queryByRole('button', { name: /while asleep/ })).toBeNull()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mon 4' })).toHaveFocus())
  })

  it('closing the list by Escape returns focus to the marker, not the day header', async () => {
    renderFixed([SWIM])
    const button = marker('1 while asleep before 9am on Monday 4')
    await userEvent.click(button)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(button).toHaveFocus())
  })

  it('edits a hidden event through its popover; moved into the window, it is drawn', async () => {
    const onEventEdit = vi.fn()
    renderFixed([SWIM], { onEventEdit, use24h: true })
    await userEvent.click(marker('1 while asleep before 09:00 on Monday 4'))
    await userEvent.click(screen.getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.clear(screen.getByLabelText('Title'))
    await userEvent.type(screen.getByLabelText('Title'), 'Noon swim')
    for (const [name, value] of [
      ['Start hour', '12'],
      ['End hour', '13'],
    ] as const) {
      const hour = screen.getByRole('spinbutton', { name })
      fireEvent.focus(hour)
      fireEvent.change(hour, { target: { value } })
      fireEvent.blur(hour)
    }
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect(onEventEdit).toHaveBeenCalledTimes(1)
    expect((onEventEdit.mock.calls[0][0] as CalendarEvent).title).toBe('Noon swim')
    expect(screen.queryByRole('button', { name: /while asleep/ })).toBeNull()
    expect(screen.getByRole('button', { name: /noon swim/i })).toBeInTheDocument()
  })

  it('gates a locked hidden event the way a chip does (confirmLockedChange)', async () => {
    const onEventDelete = vi.fn()
    const confirm = vi.fn(() => false)
    const locked: CalendarEvent = { ...SWIM, locked: true }
    renderFixed([locked], { onEventDelete, confirmLockedChange: confirm })
    await userEvent.click(marker('1 while asleep before 9am on Monday 4'))
    await userEvent.click(screen.getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(confirm).toHaveBeenCalledWith({ action: 'delete', events: [locked] })
    expect(onEventDelete).not.toHaveBeenCalled()
  })

  it('a hidden recurrence instance deletes its base event, as on the grid', async () => {
    const onEventDelete = vi.fn()
    const series: CalendarEvent = { ...SWIM, id: 'series', recurrenceDays: ['Mon', 'Tue'] }
    renderFixed([series], { onEventDelete })
    await userEvent.click(marker('1 while asleep before 9am on Tuesday 5'))
    await userEvent.click(screen.getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onEventDelete).toHaveBeenCalledWith(series)
  })

  it('counts an overnight event on both days, its continuation read-only as on the grid', async () => {
    const red: CalendarEvent = {
      id: 'red',
      title: 'Red-eye',
      start: '2026-05-04T21:00:00',
      end: '2026-05-05T06:00:00',
    }
    renderFixed([red], { onEventDelete: vi.fn() })
    marker(AFTER_MON)
    await userEvent.click(marker('1 while asleep before 9am on Tuesday 5'))
    await userEvent.click(screen.getByRole('button', { name: /red-eye/i }))
    expect(screen.getByRole('dialog', { name: 'Red-eye' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('a listed chip toggles selection on Ctrl+click when selection is on', async () => {
    const onSelectedEventIdsChange = vi.fn()
    renderFixed([SWIM], { onSelectedEventIdsChange })
    await userEvent.click(marker('1 while asleep before 9am on Monday 4'))
    fireEvent.click(screen.getByRole('button', { name: /dawn swim/i }), { ctrlKey: true })
    expect(onSelectedEventIdsChange).toHaveBeenCalledWith(['swim'])
  })
})

// #371: a marker reads "N while asleep" only where the hidden side is sleep. A plain
// `hourStart` / `hourCount` window with no sleep settings hides events "outside hours"; with
// `sleepStart` / `sleepEnd`, a side reads "while asleep" when the sleep band reaches its edge.
describe('WeekCalendarView hidden-event marker wording (#371)', () => {
  function renderPlain(extra: Partial<WeekCalendarViewProps> = {}): ReturnType<typeof render> {
    return render(
      <WeekCalendarView
        defaultWeekStart="2026-05-04"
        events={[SWIM, STRETCH, SUPPER]}
        {...WINDOW}
        fixedWindow
        {...extra}
      />,
    )
  }

  it('reads "outside hours" for a plain hour window', async () => {
    renderPlain()
    const before = marker('2 outside hours before 9am on Monday 4')
    expect(visibleText(before)).toBe('2 outside hours')
    expect(visibleText(marker('1 outside hours after 5pm on Monday 4'))).toBe('1 outside hours')
    expect(screen.queryByRole('button', { name: /while asleep/ })).toBeNull()
    await userEvent.click(before)
    const list = screen.getByRole('dialog', { name: 'Monday 4, before 9am' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
  })

  it('reads "while asleep" on both sides when the sleep band reaches both edges', () => {
    renderPlain({ sleepStart: 17, sleepEnd: 9 })
    expect(visibleText(marker(BEFORE_MON))).toBe('2 while asleep')
    expect(visibleText(marker(AFTER_MON))).toBe('1 while asleep')
  })

  it('reads "while asleep" only on the side the sleep band reaches', () => {
    renderPlain({ sleepStart: 23, sleepEnd: 9 })
    marker(BEFORE_MON)
    marker('1 outside hours after 5pm on Monday 4')
  })

  it('reads "outside hours" before the window when sleep ends earlier', () => {
    renderPlain({ sleepStart: 17, sleepEnd: 6 })
    marker('2 outside hours before 9am on Monday 4')
    marker(AFTER_MON)
  })
})

// #371: without `fixedWindow`, the window grows to draw events in the sleep band, and every chip
// path works on them. One Monday column (no column rects in happy-dom, so a drop lands on it);
// awake 9am-5pm, so the window grows to 6am for the 6am event and 6am-9am is shaded as sleep.
describe('WeekCalendarView sleep-band events without fixedWindow (#371)', () => {
  function renderBand(extra: Partial<WeekCalendarViewProps>): ReturnType<typeof render> {
    return render(
      <WeekCalendarView
        defaultWeekStart="2026-05-04"
        dayCount={1}
        events={[SWIM]}
        dayWindows={AWAKE}
        {...extra}
      />,
    )
  }

  it('draws the event in the shaded sleep band', () => {
    renderBand({})
    expect(screen.getAllByTestId('sleep-region').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /dawn swim/i })).toBeInTheDocument()
  })

  it('edits it through its popover', async () => {
    const onEventEdit = vi.fn()
    renderBand({ onEventEdit })
    await userEvent.click(screen.getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await userEvent.clear(screen.getByLabelText('Title'))
    await userEvent.type(screen.getByLabelText('Title'), 'Long swim')
    await userEvent.click(screen.getByRole('button', { name: /save/i }))
    expect((onEventEdit.mock.calls[0][0] as CalendarEvent).title).toBe('Long swim')
  })

  it('deletes it through its popover', async () => {
    const onEventDelete = vi.fn()
    renderBand({ onEventDelete })
    await userEvent.click(screen.getByRole('button', { name: /dawn swim/i }))
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onEventDelete).toHaveBeenCalledWith(SWIM)
    expect(screen.queryByRole('button', { name: /dawn swim/i })).toBeNull()
  })

  it('moves it within the sleep band', () => {
    const onEventMove = vi.fn()
    renderBand({ onEventMove })
    // The window starts at 6am: 14px per 15-minute slot from the grid top (y 100 = slot 7:45).
    const chip = screen.getByRole('button', { name: /dawn swim/i })
    fireEvent.pointerDown(chip, { clientY: 2, clientX: 100 })
    fireEvent.pointerMove(chip, { clientY: 30, clientX: 100 })
    fireEvent.pointerUp(chip)
    expect(onEventMove).toHaveBeenCalledTimes(1)
    const moved = onEventMove.mock.calls[0][0] as CalendarEvent
    expect(moved.start).toBe(new Date(2026, 4, 4, 6, 30).toISOString())
    expect(moved.end).toBe(new Date(2026, 4, 4, 7, 30).toISOString())
  })

  it('resizes its end within the sleep band', () => {
    const onEventResize = vi.fn()
    renderBand({ onEventResize })
    const handle = document.querySelector('[data-resize="end"]')!
    fireEvent.pointerDown(handle, { clientY: 50, clientX: 100 })
    fireEvent.pointerMove(handle, { clientY: 100, clientX: 100 })
    fireEvent.pointerUp(handle)
    expect(onEventResize).toHaveBeenCalledTimes(1)
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe(
      new Date('2026-05-04T08:00:00').toISOString(),
    )
  })
})

describe('WeekCalendarView listed chips lockedLabel', () => {
  it('names a listed locked chip with lockedLabel', async () => {
    const user = userEvent.setup()
    renderFixed([{ ...SUPPER, locked: true }], { lockedLabel: 'fixed' })
    await user.click(marker(AFTER_MON))
    const list = await screen.findByRole('dialog')
    expect(within(list).getByRole('button', { name: /Supper club.*, fixed$/ })).toBeInTheDocument()
  })
})
