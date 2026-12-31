import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// #372: a Shift+drag create fans out by local calendar day. Each copy keeps the drawn wall-clock
// time on its own day, even where the first copy's time does not exist: Chile springs forward at
// midnight, so Sun 6 Sep 2026 has no 00:00 in America/Santiago (it starts at 01:00).
const COL_PX = 100
const HOUR_PX = 40
const SAT = 0
const SUN = 1
const MON = 2
const TUE = 3

const ORIGINAL_TZ = process.env['TZ']

afterEach(() => {
  vi.restoreAllMocks()
  if (ORIGINAL_TZ === undefined) delete process.env['TZ']
  else process.env['TZ'] = ORIGINAL_TZ
})

/** A 4-day view from `start`, the full day on a 40px hour. */
function renderDays(start: string, onEventCreate: (e: Omit<CalendarEvent, 'id'>) => void): void {
  render(
    <WeekCalendarView
      defaultWeekStart={start}
      dayCount={4}
      events={[]}
      hourStart={0}
      hourCount={24}
      hourHeight={HOUR_PX}
      use24h
      onEventCreate={onEventCreate}
    />,
  )
}

/** The day columns, in order: each drag cell's parent. */
function dayColumns(): HTMLElement[] {
  const cols = new Set<HTMLElement>()
  document.querySelectorAll('[data-drag-cell]').forEach((cell) => {
    cols.add(cell.parentElement!)
  })
  return [...cols]
}

/** Lay the columns side by side, `COL_PX` wide; the grid itself sits at the origin. */
function layOutColumns(): void {
  const cols = dayColumns()
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const i = cols.indexOf(this as HTMLElement)
    const left = i === -1 ? 0 : i * COL_PX
    const width = i === -1 ? 0 : COL_PX
    return {
      left,
      right: left + width,
      top: 0,
      bottom: 0,
      width,
      height: 0,
      x: left,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect
  })
}

/** Drag a 15-minute slot at `hour` from day `from` to day `to`, Shift held when they differ. */
function dragCreate(from: number, to: number, hour: number): void {
  layOutColumns()
  const cell = dayColumns()[from]!.querySelectorAll('[data-drag-cell]')[hour]!
  const shiftKey = from !== to
  fireEvent.pointerDown(cell, { pointerId: 1, clientX: from * COL_PX + 1, clientY: hour * HOUR_PX })
  fireEvent.pointerMove(cell, {
    pointerId: 1,
    clientX: to * COL_PX + 1,
    clientY: hour * HOUR_PX + 1,
    shiftKey,
  })
  fireEvent.pointerUp(cell, { pointerId: 1, shiftKey })
}

function setTime(which: 'Start' | 'End', hour: number, minute: number): void {
  const h = screen.getByRole('spinbutton', { name: `${which} hour` })
  fireEvent.change(h, { target: { value: String(hour) } })
  fireEvent.blur(h)
  const m = screen.getByRole('spinbutton', { name: `${which} minute` })
  fireEvent.change(m, { target: { value: String(minute) } })
  fireEvent.blur(m)
}

async function submit(title: string, allDay: boolean): Promise<void> {
  await userEvent.type(screen.getByLabelText('Event title'), title)
  if (allDay) await userEvent.click(screen.getByRole('checkbox', { name: /all day/i }))
  await userEvent.click(screen.getByRole('button', { name: 'Create' }))
}

function created(onEventCreate: ReturnType<typeof vi.fn>): Array<{ start: number; end: number }> {
  return onEventCreate.mock.calls.map(([e]) => {
    const evt = e as CalendarEvent
    return { start: new Date(evt.start).getTime(), end: new Date(evt.end).getTime() }
  })
}

/** Local wall-clock `hour:minute` on 2026-09-`day`, as the viewer's zone resolves it. */
function sep(day: number, hour = 0, minute = 0): number {
  return new Date(2026, 8, day, hour, minute).getTime()
}

describe('WeekCalendarView all-day create (#372)', () => {
  it('a single-day all-day create covers that local day', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventCreate = vi.fn()
    renderDays('2026-09-05', onEventCreate)
    dragCreate(SUN, SUN, 9)
    await submit('Holiday', true)
    expect(onEventCreate).toHaveBeenCalledTimes(1)
    expect(onEventCreate.mock.calls[0]![0]).toMatchObject({ title: 'Holiday', allDay: true })
    // Sunday's first instant is 01:00 (no midnight that day); it ends at Monday's midnight.
    expect(created(onEventCreate)).toEqual([{ start: sep(6), end: sep(7) }])
  })

  it('a Shift+drag all-day create starts and ends each copy at its own local midnight', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventCreate = vi.fn()
    renderDays('2026-09-05', onEventCreate)
    dragCreate(SAT, MON, 9)
    expect(screen.getByText(/creates 3 events/i)).toBeInTheDocument()
    await submit('Trip', true)
    expect(created(onEventCreate)).toEqual([
      { start: sep(5), end: sep(6) },
      { start: sep(6), end: sep(7) },
      { start: sep(7), end: sep(8) },
    ])
    // Monday's copy really is at midnight, not at the 01:00 the skipped Sunday midnight parses to.
    expect(new Date(sep(7)).getHours()).toBe(0)
    for (const [e] of onEventCreate.mock.calls) {
      expect(e).toMatchObject({ title: 'Trip', allDay: true })
    }
  })

  it('an overnight all-day Shift+drag gives one non-overlapping day per counted event', async () => {
    process.env['TZ'] = 'America/New_York'
    const onEventCreate = vi.fn()
    renderDays('2026-05-04', onEventCreate)
    dragCreate(0, 2, 23)
    setTime('End', 1, 0) // 23:00 -> 01:00 reaches into the next day
    expect(screen.getByText(/creates 3 events/i)).toBeInTheDocument()
    await submit('Retreat', true)
    const may = (day: number): number => new Date(2026, 4, day).getTime()
    expect(created(onEventCreate)).toEqual([
      { start: may(4), end: may(5) },
      { start: may(5), end: may(6) },
      { start: may(6), end: may(7) },
    ])
  })
})

describe('WeekCalendarView timed Shift+drag create across a DST change (#372)', () => {
  it('keeps the drawn wall-clock time on every day, even when the first day skips it', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventCreate = vi.fn()
    renderDays('2026-09-05', onEventCreate)
    dragCreate(SUN, TUE, 0)
    setTime('Start', 0, 30)
    setTime('End', 2, 0)
    await submit('Swim', false)
    expect(created(onEventCreate)).toEqual([
      // 00:30 does not exist on Sunday: it resolves to 01:30 and keeps its drawn 1h30.
      { start: sep(6, 0, 30), end: sep(6, 3) },
      { start: sep(7, 0, 30), end: sep(7, 2) },
      { start: sep(8, 0, 30), end: sep(8, 2) },
    ])
    expect(new Date(sep(7, 0, 30)).getHours()).toBe(0)
  })

  it('keeps an overnight timed range on each copy, ending on its next day', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventCreate = vi.fn()
    renderDays('2026-09-05', onEventCreate)
    dragCreate(SAT, MON, 23)
    setTime('End', 0, 30)
    await submit('Night shift', false)
    expect(created(onEventCreate)).toEqual([
      { start: sep(5, 23), end: sep(6, 0, 30) },
      { start: sep(6, 23), end: sep(7, 0, 30) },
      { start: sep(7, 23), end: sep(8, 0, 30) },
    ])
  })
})

describe('WeekCalendarView create on a spring-forward night', () => {
  /** Local wall-clock on 2026-03-08, the day New York skips 02:00 to 03:00. */
  const mar = (hour: number, minute = 0): number => new Date(2026, 2, 8, hour, minute).getTime()

  it.each([
    ['starts in the skipped hour', [2, 0], [3, 30], mar(3), mar(4, 30)],
    ['ends in the skipped hour', [1, 30], [2, 30], mar(1, 30), mar(3, 30)],
    ['starts in it and ends well after', [2, 30], [5, 0], mar(3, 30), mar(6)],
    ['spans it with two times that exist', [1, 0], [4, 0], mar(1), mar(4)],
  ] as const)('a range that %s', async (_, from, to, start, end) => {
    process.env['TZ'] = 'America/New_York'
    const onEventCreate = vi.fn()
    renderDays('2026-03-08', onEventCreate)
    dragCreate(0, 0, 9)
    setTime('Start', from[0], from[1])
    setTime('End', to[0], to[1])
    await submit('Night', false)
    expect(created(onEventCreate)).toEqual([{ start, end }])
  })
})
