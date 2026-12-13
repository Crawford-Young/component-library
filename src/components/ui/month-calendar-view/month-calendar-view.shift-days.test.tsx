import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { MonthCalendarView } from './month-calendar-view'

// #395: a selection move by whole days keeps the event's local wall-clock time across a skipped
// midnight (#390 did the same for WeekCalendarView). Chile springs forward at midnight, so Sun
// 6 Sep 2026 has no 00:00 in America/Santiago: `2026-09-06T00:00:00` parses to 01:00.
const ORIGINAL_TZ = process.env['TZ']

afterEach(() => {
  if (ORIGINAL_TZ === undefined) delete process.env['TZ']
  else process.env['TZ'] = ORIGINAL_TZ
})

/** Local wall-clock `hour:minute` on 2026-09-`day` as the viewer's zone resolves it, an instant. */
function sep(day: number, hour = 0, minute = 0): string {
  return new Date(2026, 8, day, hour, minute).toISOString()
}

async function moveBy(
  events: CalendarEvent[],
  days: number,
): Promise<Array<Pick<CalendarEvent, 'start' | 'end'>>> {
  const onEventMove = vi.fn()
  render(
    <MonthCalendarView
      date={new Date(2026, 8, 10)}
      events={events}
      defaultSelectedEventIds={events.map((e) => e.id)}
      selectionToolbar={(ctx) => (
        <button type="button" onClick={() => ctx.moveByDays(days)}>
          Move
        </button>
      )}
      onEventMove={onEventMove}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Move' }))
  return onEventMove.mock.calls.map(([e]) => {
    const evt = e as CalendarEvent
    return { start: evt.start, end: evt.end }
  })
}

describe('MonthCalendarView moveByDays across a skipped local midnight (#395)', () => {
  it('moves offsetless local text by its written wall clock, not the 01:00 it parses to', async () => {
    process.env['TZ'] = 'America/Santiago'
    const result = await moveBy(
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
      1,
    )
    expect(result).toEqual([
      { start: sep(7), end: sep(8) },
      { start: sep(7, 0, 30), end: sep(7, 2) },
    ])
    expect(new Date(sep(7)).getHours()).toBe(0)
  })

  it('an all-day instant at the start of its local day keeps the start of the target day', async () => {
    process.env['TZ'] = 'America/Santiago'
    const result = await moveBy(
      [{ id: 'h', title: 'Holiday', start: sep(6), end: sep(7), allDay: true }],
      1,
    )
    expect(result).toEqual([{ start: sep(7), end: sep(8) }])
  })

  it('a Z instant keeps the local time it is drawn at', async () => {
    process.env['TZ'] = 'America/Santiago'
    const result = await moveBy(
      [
        {
          id: 'r',
          title: 'Run',
          start: '2026-09-07T12:00:00.000Z',
          end: '2026-09-07T13:30:00.000Z',
        },
      ],
      -1,
    )
    // 09:00-10:30 local (UTC-3) on Monday, a day earlier.
    expect(result).toEqual([{ start: sep(6, 9), end: sep(6, 10, 30) }])
  })
})
