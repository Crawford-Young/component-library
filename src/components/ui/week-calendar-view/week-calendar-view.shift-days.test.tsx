import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent, EventSelectionContext } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

// #390: a selection move by whole days keeps the event's local wall-clock time across a skipped
// midnight. Chile springs forward at midnight, so Sun 6 Sep 2026 has no 00:00 in
// America/Santiago: `2026-09-06T00:00:00` parses to 01:00, and stepping that parsed hour put
// every later day's copy at 01:00.
const COL_PX = 100
const HOUR_PX = 40
const SAT = '2026-09-05'

const ORIGINAL_TZ = process.env['TZ']

afterEach(() => {
  vi.restoreAllMocks()
  if (ORIGINAL_TZ === undefined) delete process.env['TZ']
  else process.env['TZ'] = ORIGINAL_TZ
})

/** Local wall-clock `hour:minute` on 2026-09-`day` as the viewer's zone resolves it, an instant. */
function sep(day: number, hour = 0, minute = 0): string {
  return new Date(2026, 8, day, hour, minute).toISOString()
}

function Toolbar(ctx: EventSelectionContext): React.ReactNode {
  return (
    <>
      <button type="button" onClick={() => ctx.moveByDays(1)}>
        Move later
      </button>
      <button type="button" onClick={() => ctx.moveByDays(-1)}>
        Move earlier
      </button>
    </>
  )
}

/** A 4-day view from Saturday 5 Sep, the full day on a 40px hour, `ids` selected. */
function renderSelected(
  events: CalendarEvent[],
  ids: string[],
  onEventMove: (e: CalendarEvent) => void,
): void {
  render(
    <WeekCalendarView
      defaultWeekStart={SAT}
      dayCount={4}
      events={events}
      hourStart={0}
      hourCount={24}
      hourHeight={HOUR_PX}
      use24h
      defaultSelectedEventIds={ids}
      selectionToolbar={Toolbar}
      onEventMove={onEventMove}
    />,
  )
}

function moved(onEventMove: ReturnType<typeof vi.fn>): Array<Pick<CalendarEvent, 'start' | 'end'>> {
  return onEventMove.mock.calls.map(([e]) => {
    const evt = e as CalendarEvent
    return { start: evt.start, end: evt.end }
  })
}

describe('WeekCalendarView moveByDays across a skipped local midnight (#390)', () => {
  it('moves offsetless local text by its written wall clock, not the 01:00 it parses to', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventMove = vi.fn()
    renderSelected(
      [
        {
          id: 'h',
          title: 'Holiday',
          start: '2026-09-06T00:00:00',
          end: '2026-09-07T00:00:00',
          allDay: true,
        },
        { id: 's', title: 'Swim', start: '2026-09-06T00:30:00', end: '2026-09-06T02:00:00' },
      ],
      ['h', 's'],
      onEventMove,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Move later' }))
    expect(moved(onEventMove)).toEqual([
      { start: sep(7), end: sep(8) },
      { start: sep(7, 0, 30), end: sep(7, 2) },
    ])
    // Monday's start really is midnight, not the 01:00 the skipped Sunday midnight parses to.
    expect(new Date(sep(7)).getHours()).toBe(0)
  })

  it('an all-day instant at the start of its local day keeps the start of the target day', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventMove = vi.fn()
    // Sunday's first instant (01:00 local, as the form's own all-day create emits it) to Monday's.
    renderSelected(
      [{ id: 'h', title: 'Holiday', start: sep(6), end: sep(7), allDay: true }],
      ['h'],
      onEventMove,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Move later' }))
    expect(moved(onEventMove)).toEqual([{ start: sep(7), end: sep(8) }])
  })

  it('an all-day instant off its day start keeps its own local time', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventMove = vi.fn()
    renderSelected(
      [
        {
          id: 'h',
          title: 'Holiday',
          start: '2026-09-07T12:00:00.000Z',
          end: '2026-09-08T12:00:00.000Z',
          allDay: true,
        },
      ],
      ['h'],
      onEventMove,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Move earlier' }))
    // 09:00 local (UTC-3) on Monday and Tuesday, a day earlier each.
    expect(moved(onEventMove)).toEqual([{ start: sep(6, 9), end: sep(7, 9) }])
  })

  it('a timed instant keeps the local time it is drawn at, its output still an instant', async () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventMove = vi.fn()
    // 00:00 at UTC-4 is Sunday's 01:00 local: a real 01:00 event looks exactly like this.
    renderSelected(
      [
        {
          id: 'r',
          title: 'Run',
          start: '2026-09-06T00:00:00-04:00',
          end: '2026-09-06T06:00:00.000Z',
        },
      ],
      ['r'],
      onEventMove,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Move later' }))
    expect(moved(onEventMove)).toEqual([{ start: sep(7, 1), end: sep(7, 3) }])
  })
})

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

describe('WeekCalendarView group drag across a skipped local midnight (#390)', () => {
  it('a follower stored as offsetless local text keeps its written wall clock', () => {
    process.env['TZ'] = 'America/Santiago'
    const onEventMove = vi.fn()
    renderSelected(
      [
        { id: 'a', title: 'Alpha', start: '2026-09-05T09:00:00', end: '2026-09-05T10:00:00' },
        { id: 'm', title: 'Midnight', start: '2026-09-06T00:00:00', end: '2026-09-06T03:00:00' },
      ],
      ['a', 'm'],
      onEventMove,
    )
    layOutColumns()
    const alpha = screen.getAllByRole('button', { name: /^Alpha/ })[0]!
    const y = 9 * HOUR_PX + 1
    fireEvent.pointerDown(alpha, { clientX: 1, clientY: y })
    fireEvent.pointerMove(alpha, { clientX: COL_PX + 1, clientY: y })
    fireEvent.pointerUp(alpha, { clientX: COL_PX + 1, clientY: y })
    expect(moved(onEventMove)).toEqual([
      { start: sep(6, 9), end: sep(6, 10) },
      { start: sep(7), end: sep(7, 3) },
    ])
  })
})
