import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import type { CalendarEventClickInfo } from '@/components/ui/week-calendar-view'
import { WeekCalendarView } from './week-calendar-view'

// #383: `onEventClick(piece, info)`. The first argument is the drawn piece, as ever; `info`
// names the stored event and the real occurrence behind it.
const WEEK = '2026-05-03'

function renderClick(events: CalendarEvent[]) {
  const onEventClick = vi.fn<(event: CalendarEvent, info: CalendarEventClickInfo) => void>()
  render(
    <WeekCalendarView
      defaultWeekStart={WEEK}
      events={events}
      hourStart={0}
      hourCount={24}
      onEventClick={onEventClick}
    />,
  )
  return onEventClick
}

describe('WeekCalendarView onEventClick occurrence info (#383)', () => {
  it('a plain event: the piece, the stored event and the occurrence are one event', () => {
    const plain: CalendarEvent = {
      id: 'p',
      title: 'Planning',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T10:00:00',
    }
    const onEventClick = renderClick([plain])
    fireEvent.click(screen.getByRole('button', { name: /planning/i }))
    expect(onEventClick).toHaveBeenCalledTimes(1)
    const [piece, info] = onEventClick.mock.calls[0]!
    expect(piece).toEqual(plain)
    expect(info).toEqual({
      source: plain,
      occurrence: plain,
      isOverflow: false,
      isRecurrence: false,
    })
  })

  it('an overflow middle-day piece: the stored event with its real start and end', () => {
    const trip: CalendarEvent = {
      id: 'c',
      title: 'Conference',
      start: '2026-05-04T20:00:00',
      end: '2026-05-07T08:00:00',
    }
    const onEventClick = renderClick([trip])
    // Mon 4th start, Tue 5th (middle), Wed 6th (middle), Thu 7th (end).
    const chips = screen.getAllByRole('button', { name: /conference/i })
    expect(chips).toHaveLength(4)
    fireEvent.click(chips[1]!)
    const [piece, info] = onEventClick.mock.calls[0]!
    expect(piece.id).toBe('c:overflow:2026-05-05')
    expect(info.isOverflow).toBe(true)
    expect(info.isRecurrence).toBe(false)
    expect(info.source).toEqual(trip)
    expect(info.occurrence).toEqual(trip)
  })

  it("a recurring piece: the stored series event and that day's real occurrence", () => {
    const series: CalendarEvent = {
      id: 's',
      title: 'Standup',
      start: '2026-05-04T09:00:00',
      end: '2026-05-04T09:30:00',
      recurrenceDays: ['Mon', 'Wed'],
      recurrenceFrequency: 'weekly',
    }
    const onEventClick = renderClick([series])
    const chips = screen.getAllByRole('button', { name: /standup/i })
    expect(chips).toHaveLength(2)
    fireEvent.click(chips[1]!)
    const [piece, info] = onEventClick.mock.calls[0]!
    expect(piece.id).toBe('s:recur:2026-05-06')
    expect(info.isRecurrence).toBe(true)
    expect(info.isOverflow).toBe(false)
    expect(info.source).toEqual(series)
    expect(info.occurrence).toEqual(piece)
    expect(new Date(info.occurrence.start).getTime()).toBe(
      new Date('2026-05-06T09:00:00').getTime(),
    )
    expect(new Date(info.occurrence.end).getTime()).toBe(new Date('2026-05-06T09:30:00').getTime())
  })

  it("an overflow piece of a recurring occurrence is both, with that occurrence's real span", () => {
    const series: CalendarEvent = {
      id: 'n',
      title: 'Night shift',
      start: '2026-05-04T22:00:00',
      end: '2026-05-05T06:00:00',
      recurrenceDays: ['Mon', 'Wed'],
      recurrenceFrequency: 'weekly',
    }
    const onEventClick = renderClick([series])
    const chips = screen.getAllByRole('button', { name: /night shift/i })
    // Wed's recurrence ends Thu 06:00: its continuation is the one on Thu.
    fireEvent.click(chips[chips.length - 1]!)
    const [piece, info] = onEventClick.mock.calls[0]!
    expect(piece.id).toContain(':overflow:2026-05-07')
    expect(info.isOverflow).toBe(true)
    expect(info.isRecurrence).toBe(true)
    expect(info.source).toEqual(series)
    expect(new Date(info.occurrence.start).getTime()).toBe(
      new Date('2026-05-06T22:00:00').getTime(),
    )
    expect(new Date(info.occurrence.end).getTime()).toBe(new Date('2026-05-07T06:00:00').getTime())
  })
})
