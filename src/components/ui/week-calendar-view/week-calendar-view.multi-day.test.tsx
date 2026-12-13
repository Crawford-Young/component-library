import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import {
  splitOvernightEvents,
  WeekCalendarView,
  type WeekCalendarViewProps,
} from './week-calendar-view'

// #378: a timed event spanning more than two local days is drawn on every day it covers — a
// full-day continuation on each middle day, the 00:00-end part on its last day. The week of
// Sun 3 May 2026: Monday 4 May is column 1.
const WEEK = '2026-05-03'
const MON = 1
const TUE = 2
const WED = 3
const THU = 4

function renderWeek(
  evts: CalendarEvent[],
  extra: Partial<WeekCalendarViewProps> = {},
): ReturnType<typeof render> {
  return render(
    <WeekCalendarView
      defaultWeekStart={WEEK}
      events={evts}
      hourStart={0}
      hourCount={24}
      use24h
      {...extra}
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

function chipsIn(col: number, name: RegExp): HTMLElement[] {
  return within(dayColumns()[col]!).queryAllByRole('button', { name })
}

/** The chip's positioned root (the trigger's parent), as top / height percentages. */
function box(chip: HTMLElement): { top: number; height: number } {
  const root = chip.parentElement!
  return { top: parseFloat(root.style.top), height: parseFloat(root.style.height) }
}

describe('WeekCalendarView multi-day timed events (#378)', () => {
  it('draws a 3-day event on its middle day as a full-day continuation', () => {
    renderWeek([
      { id: 'm3', title: 'Conference', start: '2026-05-04T20:00:00', end: '2026-05-06T08:00:00' },
    ])
    expect(screen.getAllByRole('button', { name: /conference/i })).toHaveLength(3)
    expect(chipsIn(MON, /conference/i)).toHaveLength(1)
    const [tue] = chipsIn(TUE, /conference/i)
    expect(tue).toHaveAccessibleName(/00:00.00:00/)
    expect(box(tue!)).toEqual({ top: 0, height: 100 })
    const [wed] = chipsIn(WED, /conference/i)
    expect(wed).toHaveAccessibleName(/00:00.08:00/)
    expect(box(wed!).top).toBe(0)
    expect(box(wed!).height).toBeCloseTo((8 / 24) * 100, 5)
  })

  it('draws a 4-day event on both middle days, each a full day', () => {
    renderWeek([
      { id: 'm4', title: 'Offsite', start: '2026-05-04T20:00:00', end: '2026-05-07T08:00:00' },
    ])
    expect(screen.getAllByRole('button', { name: /offsite/i })).toHaveLength(4)
    for (const col of [TUE, WED]) {
      const chips = chipsIn(col, /offsite/i)
      expect(chips).toHaveLength(1)
      expect(chips[0]).toHaveAccessibleName(/00:00.00:00/)
      expect(box(chips[0]!)).toEqual({ top: 0, height: 100 })
    }
    expect(chipsIn(THU, /offsite/i)[0]).toHaveAccessibleName(/00:00.08:00/)
  })

  it('ending exactly at midnight leaves its last middle day full and nothing on the end day', () => {
    renderWeek([
      { id: 'mn', title: 'Retreat', start: '2026-05-04T20:00:00', end: '2026-05-07T00:00:00' },
    ])
    expect(screen.getAllByRole('button', { name: /retreat/i })).toHaveLength(3)
    expect(chipsIn(TUE, /retreat/i)).toHaveLength(1)
    expect(chipsIn(WED, /retreat/i)).toHaveLength(1)
    expect(chipsIn(THU, /retreat/i)).toHaveLength(0)
  })

  it('draws the middle days of an event that started before the shown week', () => {
    renderWeek([
      { id: 'pre', title: 'Expedition', start: '2026-05-01T20:00:00', end: '2026-05-05T08:00:00' },
    ])
    // Sun and Mon are middle days; Tue holds the end part. The start day (Fri) is off the grid.
    const cols = [0, MON, TUE].map((col) => chipsIn(col, /expedition/i))
    expect(cols.map((c) => c.length)).toEqual([1, 1, 1])
    expect(cols[0]![0]).toHaveAccessibleName(/00:00.00:00/)
    expect(cols[1]![0]).toHaveAccessibleName(/00:00.00:00/)
    expect(cols[2]![0]).toHaveAccessibleName(/00:00.08:00/)
  })

  it('keeps a middle-day continuation read-only, as the end-day continuation is', async () => {
    const onEventMove = vi.fn()
    const onEventResize = vi.fn()
    renderWeek(
      [{ id: 'ro', title: 'Workshop', start: '2026-05-04T20:00:00', end: '2026-05-06T08:00:00' }],
      { onEventMove, onEventResize, onEventEdit: vi.fn(), onEventDelete: vi.fn() },
    )
    const [tue] = chipsIn(TUE, /workshop/i)
    const strip = tue!.parentElement!.querySelector('[data-resize="end"]')!
    fireEvent.pointerDown(strip, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(strip, { clientY: 160, clientX: 100 })
    fireEvent.pointerUp(strip)
    expect(onEventResize).not.toHaveBeenCalled()
    fireEvent.pointerDown(tue!, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(tue!, { clientY: 160, clientX: 100 })
    fireEvent.pointerUp(tue!)
    expect(screen.queryByTestId('ghost-event')).toBeNull()
    expect(onEventMove).not.toHaveBeenCalled()
    await userEvent.click(tue!)
    expect(screen.queryByRole('button', { name: /^edit$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^delete$/i })).not.toBeInTheDocument()
  })

  it('selects the base event from a middle-day continuation', () => {
    const onSelectedEventIdsChange = vi.fn()
    renderWeek(
      [{ id: 'sel', title: 'Summit', start: '2026-05-04T20:00:00', end: '2026-05-06T08:00:00' }],
      { onSelectedEventIdsChange },
    )
    const [tue] = chipsIn(TUE, /summit/i)
    fireEvent.click(tue!, { ctrlKey: true })
    expect(onSelectedEventIdsChange).toHaveBeenLastCalledWith(['sel'])
    // The base event is selected, so every one of its chips shows selected.
    for (const chip of screen.getAllByRole('button', { name: /summit/i })) {
      expect(chip).toHaveAccessibleName(/selected/)
    }
  })
})

describe('WeekCalendarView multi-day timed events under fixedWindow (#378)', () => {
  it('draws the middle day through the whole window, both edges cut', () => {
    renderWeek(
      [{ id: 'fw', title: 'Hackathon', start: '2026-05-04T20:00:00', end: '2026-05-06T08:00:00' }],
      { hourStart: 9, hourCount: 8, fixedWindow: true },
    )
    // Mon 20:00-24:00 is after the window, Wed 0:00-8:00 before it: only Tuesday is drawn.
    expect(screen.getAllByRole('button', { name: /hackathon/i })).toHaveLength(1)
    const [tue] = chipsIn(TUE, /hackathon/i)
    expect(box(tue!)).toEqual({ top: 0, height: 100 })
    expect(tue!.parentElement).toHaveClass('rounded-t-none', 'rounded-b-none')
  })
})

describe('WeekCalendarView multi-day timed events across a DST change (#378)', () => {
  const ORIGINAL_TZ = process.env['TZ']

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) delete process.env['TZ']
    else process.env['TZ'] = ORIGINAL_TZ
  })

  it('steps local days, so the spring-forward day is one full-day continuation', () => {
    process.env['TZ'] = 'America/New_York'
    // US clocks spring forward on Sun 8 Mar 2026: that local day is 23 hours long.
    render(
      <WeekCalendarView
        defaultWeekStart="2026-03-08"
        events={[
          { id: 'dst', title: 'Vigil', start: '2026-03-07T20:00:00', end: '2026-03-10T08:00:00' },
        ]}
        hourStart={0}
        hourCount={24}
        use24h
      />,
    )
    // Week of Sun 8 Mar: Sun (the short day) and Mon are middle days, Tue holds the end part;
    // the Saturday start is off the grid.
    const counts = [0, 1, 2, 3].map((col) => chipsIn(col, /vigil/i).length)
    expect(counts).toEqual([1, 1, 1, 0])
    for (const col of [0, 1]) {
      expect(chipsIn(col, /vigil/i)[0]).toHaveAccessibleName(/00:00.00:00/)
    }
    expect(chipsIn(2, /vigil/i)[0]).toHaveAccessibleName(/00:00.08:00/)
  })
})

describe('splitOvernightEvents does work only for the shown days (#378)', () => {
  // The week of Sun 3 May 2026, as the view builds it: one contiguous run of local days.
  const WEEK_DAYS = Array.from({ length: 7 }, (_, i) => new Date(2026, 4, 3 + i))
  // Local-date reads allowed per shown day: a loop over every day of a 2,000-year span makes
  // hundreds of thousands of them.
  const READS_PER_SHOWN_DAY = 20

  const MILLENNIA: CalendarEvent = {
    id: 'long',
    title: 'Long',
    start: '1000-01-01T20:00:00',
    end: '2999-01-01T08:00:00',
  }

  it('yields exactly one full-day piece per shown day of a far-reaching span', () => {
    const pieces = splitOvernightEvents([MILLENNIA], WEEK_DAYS)
    expect(pieces.map((p) => p.id)).toEqual([
      'long',
      ...WEEK_DAYS.map((d) => `long:overflow:2026-05-0${d.getDate()}`),
    ])
    for (const [i, piece] of pieces.slice(1).entries()) {
      expect(new Date(piece.start)).toEqual(WEEK_DAYS[i])
      expect(new Date(piece.end)).toEqual(new Date(2026, 4, 4 + i))
    }
  })

  it('steps only through the shown days, however far the span reaches either side', () => {
    const getDate = vi.spyOn(Date.prototype, 'getDate')
    try {
      splitOvernightEvents([MILLENNIA], WEEK_DAYS)
      expect(getDate.mock.calls.length).toBeLessThanOrEqual(READS_PER_SHOWN_DAY * WEEK_DAYS.length)
    } finally {
      getDate.mockRestore()
    }
  })

  it('draws a far-future end as one chip per shown day', () => {
    renderWeek([{ ...MILLENNIA, start: '2026-05-04T20:00:00', title: 'Sabbatical' }])
    // Mon holds the start; Tue to Sat a full-day continuation each.
    expect([0, 1, 2, 3, 4, 5, 6].map((col) => chipsIn(col, /sabbatical/i).length)).toEqual([
      0, 1, 1, 1, 1, 1, 1,
    ])
  })
})
