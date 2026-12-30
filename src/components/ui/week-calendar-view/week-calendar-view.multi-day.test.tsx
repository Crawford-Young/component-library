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

/** The chip root's inline left / width, as `getEventStyle` writes them. */
function across(chip: HTMLElement): { left: string; width: string } {
  const root = chip.parentElement!
  return { left: root.style.left, width: root.style.width }
}

/** A middle-day continuation's strip (#381): the left quarter of its column. */
const STRIP = { left: 'calc(0% + 1px)', width: 'calc(25% - 2px)' }
const FULL_WIDTH = { left: 'calc(0% + 1px)', width: 'calc(100% - 2px)' }

describe('WeekCalendarView multi-day timed events (#378)', () => {
  it('draws a 3-day event on its middle day as a full-day continuation', () => {
    renderWeek([
      { id: 'm3', title: 'Conference', start: '2026-05-04T20:00:00', end: '2026-05-06T08:00:00' },
    ])
    expect(screen.getAllByRole('button', { name: /conference/i })).toHaveLength(3)
    expect(chipsIn(MON, /conference/i)).toHaveLength(1)
    const [tue] = chipsIn(TUE, /conference/i)
    expect(tue).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
    expect(box(tue!)).toEqual({ top: 0, height: 100 })
    expect(across(tue!)).toEqual(STRIP)
    const [wed] = chipsIn(WED, /conference/i)
    expect(wed).toHaveAccessibleName(/00:00.08:00/)
    expect(box(wed!).top).toBe(0)
    expect(box(wed!).height).toBeCloseTo((8 / 24) * 100, 5)
    // The first and last pieces keep the whole column (#381).
    expect(across(chipsIn(MON, /conference/i)[0]!)).toEqual(FULL_WIDTH)
    expect(across(wed!)).toEqual(FULL_WIDTH)
  })

  it('draws a 4-day event on both middle days, each a full day', () => {
    renderWeek([
      { id: 'm4', title: 'Offsite', start: '2026-05-04T20:00:00', end: '2026-05-07T08:00:00' },
    ])
    expect(screen.getAllByRole('button', { name: /offsite/i })).toHaveLength(4)
    for (const col of [TUE, WED]) {
      const chips = chipsIn(col, /offsite/i)
      expect(chips).toHaveLength(1)
      expect(chips[0]).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
      expect(box(chips[0]!)).toEqual({ top: 0, height: 100 })
      expect(across(chips[0]!)).toEqual(STRIP)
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
    expect(cols[0]![0]).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
    expect(cols[1]![0]).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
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
    // No inert resize strip is drawn on a continuation (#563).
    expect(tue!.parentElement!.querySelector('[data-resize]')).toBeNull()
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
    expect(across(tue!)).toEqual(STRIP)
    expect(tue).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
    expect(tue!.parentElement).toHaveClass('rounded-t-none', 'rounded-b-none')
  })
})

describe('WeekCalendarView middle-day continuation strip (#381)', () => {
  const CONFERENCE: CalendarEvent = {
    id: 'conf',
    title: 'Conference',
    start: '2026-05-04T20:00:00',
    end: '2026-05-07T08:00:00',
  }

  function renderDay(evts: CalendarEvent[], day = '2026-05-05'): ReturnType<typeof render> {
    return renderWeek(evts, { dayCount: 1, defaultWeekStart: day, onEventCreate: vi.fn() })
  }

  it('draws the middle day of a day view as a left strip, the rest of the column free', () => {
    renderDay([CONFERENCE])
    const [strip] = chipsIn(0, /conference/i)
    expect(strip).toHaveAccessibleName(/^Conference ?, continues all day ?, \w+day, \w+ \d+$/)
    expect(across(strip!)).toEqual(STRIP)
    expect(box(strip!)).toEqual({ top: 0, height: 100 })
  })

  it("lays the day's timed events out beside the strip, never over it", () => {
    renderDay([
      CONFERENCE,
      { id: 'lunch', title: 'Lunch', start: '2026-05-05T12:00:00', end: '2026-05-05T13:00:00' },
    ])
    const [lunch] = chipsIn(0, /lunch/i)
    expect(across(lunch!)).toEqual({ left: 'calc(25% + 1px)', width: 'calc(75% - 2px)' })
    expect(across(chipsIn(0, /conference/i)[0]!)).toEqual(STRIP)
  })

  it('says it continues all day in the popover, with the whole event range (#427)', async () => {
    renderDay([CONFERENCE])
    await userEvent.click(chipsIn(0, /conference/i)[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Continues all day')).toBeInTheDocument()
    expect(within(dialog).getByText('Mon 4, 20:00 – Thu 7, 08:00')).toBeInTheDocument()
  })

  it('takes a recurring instance range from its own instance (#427)', async () => {
    renderDay([{ ...CONFERENCE, recurrenceDays: ['Mon'] }], '2026-05-12')
    await userEvent.click(chipsIn(0, /conference/i)[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Mon 11, 20:00 – Thu 14, 08:00')).toBeInTheDocument()
  })

  it("renders an event whose own id contains ':overflow:' with its own range", async () => {
    renderDay([{ ...CONFERENCE, id: 'x:overflow:y' }])
    await userEvent.click(chipsIn(0, /conference/i)[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Mon 4, 20:00 – Thu 7, 08:00')).toBeInTheDocument()
  })

  it("draws a week of an event whose own id contains ':overflow:' as any other (#460)", async () => {
    renderWeek([{ ...CONFERENCE, id: 'x:overflow:y' }])
    expect(screen.getAllByRole('button', { name: /conference/i })).toHaveLength(4)
    // Its first day is its own start chip, not a continuation.
    expect(chipsIn(MON, /conference/i)[0]).not.toHaveAccessibleName(/continues all day/)
    await userEvent.click(chipsIn(TUE, /conference/i)[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Conference' })
    expect(within(dialog).getByText('Mon 4, 20:00 – Thu 7, 08:00')).toBeInTheDocument()
  })
})

describe('WeekCalendarView whole-day first piece (#425)', () => {
  // Mon 4 May 00:00 to Wed 6 May 08:00: Monday's piece is the event itself, midnight to midnight.
  const HIKE: CalendarEvent = {
    id: 'hike',
    title: 'Hike',
    start: '2026-05-04T00:00:00',
    end: '2026-05-06T08:00:00',
  }
  const WINDOW = { hourStart: 8, hourCount: 10 } as const

  function renderDay(evts: CalendarEvent[], extra: Partial<WeekCalendarViewProps> = {}) {
    return renderWeek(evts, {
      dayCount: 1,
      defaultWeekStart: '2026-05-04',
      onEventCreate: vi.fn(),
      ...extra,
    })
  }

  it('draws the first day of a multi-day event that starts at midnight as a strip', () => {
    renderWeek([HIKE])
    const [mon] = chipsIn(MON, /hike/i)
    expect(mon).toHaveAccessibleName(/^Hike ?, continues all day ?, \w+day, \w+ \d+$/)
    expect(across(mon!)).toEqual(STRIP)
    expect(box(mon!)).toEqual({ top: 0, height: 100 })
    // The middle day stays a strip and the end day keeps the whole column.
    expect(across(chipsIn(TUE, /hike/i)[0]!)).toEqual(STRIP)
    expect(across(chipsIn(WED, /hike/i)[0]!)).toEqual(FULL_WIDTH)
  })

  it('draws a timed event covering 00:00 to 24:00 as a strip', () => {
    renderWeek([
      { id: 'oncall', title: 'On call', start: '2026-05-05T00:00:00', end: '2026-05-06T00:00:00' },
    ])
    const chips = screen.getAllByRole('button', { name: /on call/i })
    expect(chips).toHaveLength(1)
    expect(chipsIn(TUE, /on call/i)[0]).toHaveAccessibleName(
      /, continues all day ?, \w+day, \w+ \d+$/,
    )
    expect(across(chips[0]!)).toEqual(STRIP)
  })

  it('keeps a first day that starts after midnight whole', () => {
    renderWeek([{ ...HIKE, start: '2026-05-04T00:15:00' }])
    const [mon] = chipsIn(MON, /hike/i)
    expect(across(mon!)).toEqual(FULL_WIDTH)
    expect(mon).not.toHaveAccessibleName(/continues all day/)
  })

  it('keeps a same-day event from midnight whole', () => {
    renderWeek([{ ...HIKE, end: '2026-05-04T23:45:00' }])
    expect(across(chipsIn(MON, /hike/i)[0]!)).toEqual(FULL_WIDTH)
  })

  it('says it continues all day in the popover, with the whole range, and keeps its actions', async () => {
    renderDay([HIKE], { onEventEdit: vi.fn(), onEventDelete: vi.fn() })
    await userEvent.click(chipsIn(0, /hike/i)[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Hike' })
    expect(within(dialog).getByText('Continues all day')).toBeInTheDocument()
    expect(within(dialog).getByText('Mon 4, 00:00 – Wed 6, 08:00')).toBeInTheDocument()
    // The first piece is the event itself, so it still edits and deletes.
    expect(within(dialog).getByRole('button', { name: /^edit$/i })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /^delete$/i })).toBeInTheDocument()
  })

  it('still moves the whole event from the strip', () => {
    const onMove = vi.fn()
    renderDay([HIKE], { onEventMove: onMove })
    const [strip] = chipsIn(0, /hike/i)
    // 56px hours, so 14px slots: the press at 100px is slot 7 (01:45), 7 slots into the strip;
    // the pointer at 160px is slot 11, so the strip's start lands 4 slots down, at 01:00.
    fireEvent.pointerDown(strip!, { clientY: 100, clientX: 10 })
    fireEvent.pointerMove(strip!, { clientY: 160, clientX: 10 })
    expect(screen.getByTestId('ghost-event')).toBeInTheDocument()
    fireEvent.pointerUp(strip!)
    expect(onMove).toHaveBeenCalledOnce()
    // The whole 56-hour event moves an hour later.
    expect(onMove).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'hike',
        start: new Date(2026, 4, 4, 1, 0).toISOString(),
        end: new Date(2026, 4, 6, 9, 0).toISOString(),
      }),
    )
  })

  it('never grows the hour window, the strip cut to it (#424)', () => {
    renderDay([HIKE], WINDOW)
    const grid = document.querySelector('[data-drag-cell]')!.parentElement!.parentElement!
    const labels = Array.from(grid.firstElementChild!.querySelectorAll('[aria-hidden]')).map(
      (el) => el.textContent,
    )
    expect(labels[0]).toBe('08:00')
    expect(labels).toHaveLength(WINDOW.hourCount)
    const [strip] = chipsIn(0, /hike/i)
    expect(box(strip!)).toEqual({ top: 0, height: 100 })
    expect(strip!.parentElement).toHaveClass('rounded-t-none', 'rounded-b-none')
  })

  it('gives a strip whose own id is written as a piece its own range (#460)', async () => {
    renderDay([{ ...HIKE, id: 'trip:overflow:2026-05-04' }])
    await userEvent.click(chipsIn(0, /hike/i)[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Hike' })
    expect(within(dialog).getByText('Mon 4, 00:00 – Wed 6, 08:00')).toBeInTheDocument()
  })

  it('gives such a strip its own range beside an event under the stripped id (#460)', async () => {
    const trip: CalendarEvent = {
      id: 'trip',
      title: 'Trip',
      start: '2026-05-01T20:00:00',
      end: '2026-05-02T06:00:00',
    }
    renderDay([trip, { ...HIKE, id: 'trip:overflow:2026-05-04' }])
    await userEvent.click(chipsIn(0, /hike/i)[0]!)
    const dialog = screen.getByRole('dialog', { name: 'Hike' })
    expect(within(dialog).getByText('Mon 4, 00:00 – Wed 6, 08:00')).toBeInTheDocument()
  })

  it('draws a recurring instance that starts at midnight as a strip', () => {
    renderDay([{ ...HIKE, recurrenceDays: ['Mon'] }], { defaultWeekStart: '2026-05-11' })
    const [instance] = chipsIn(0, /hike/i)
    expect(instance).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
    expect(across(instance!)).toEqual(STRIP)
  })

  it('counts first pieces in the continuation summary (#430)', () => {
    renderWeek(['a', 'b', 'c', 'd'].map((id) => ({ ...HIKE, id, title: `Trip ${id}` })))
    expect(
      within(dayColumns()[MON]!).getByRole('button', { name: '4 events continue on Monday 4' }),
    ).toBeInTheDocument()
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
      expect(chipsIn(col, /vigil/i)[0]).toHaveAccessibleName(
        /, continues all day ?, \w+day, \w+ \d+$/,
      )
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

// #382: a recurring instance that starts before the shown range still draws its continuation on
// the shown days it covers. A weekly Fri 20:00 -> Mon 08:00 series, first instance Fri 1 May
// 2026; the week of Sun 10 May: Fri 8's instance runs through Sun 10 and Mon 11.
describe('WeekCalendarView recurring multi-day instances that start before the range (#382)', () => {
  const WEEKEND: CalendarEvent = {
    id: 'wk',
    title: 'Weekend shift',
    start: '2026-05-01T20:00:00',
    end: '2026-05-04T08:00:00',
    recurrenceDays: ['Fri'],
  }
  const counts = (cols: number): number[] =>
    Array.from({ length: cols }, (_, col) => chipsIn(col, /weekend shift/i).length)

  it('draws the Fri -> Mon instance from the previous Friday on Sun and Mon', () => {
    renderWeek([WEEKEND], { defaultWeekStart: '2026-05-10' })
    // Sun 10 full day, Mon 11 until 08:00; Fri 15's own instance and its Saturday continuation.
    expect(counts(7)).toEqual([1, 1, 0, 0, 0, 1, 1])
    expect(chipsIn(0, /weekend shift/i)[0]).toHaveAccessibleName(
      /, continues all day ?, \w+day, \w+ \d+$/,
    )
    expect(chipsIn(1, /weekend shift/i)[0]).toHaveAccessibleName(/00:00.08:00/)
  })

  it('draws nothing from an earlier instance that falls before the series start (#343)', () => {
    renderWeek([{ ...WEEKEND, start: '2026-05-15T20:00:00', end: '2026-05-18T08:00:00' }], {
      defaultWeekStart: '2026-05-10',
    })
    // Fri 8 would be an instance, but the series starts Fri 15: Sun and Mon stay empty.
    expect(counts(7)).toEqual([0, 0, 0, 0, 0, 1, 1])
  })

  it('draws the original start once when it is the instance before the range', () => {
    renderWeek([{ ...WEEKEND, start: '2026-05-08T20:00:00', end: '2026-05-11T08:00:00' }], {
      defaultWeekStart: '2026-05-10',
    })
    expect(counts(7)).toEqual([1, 1, 0, 0, 0, 1, 1])
  })

  it('draws only on the instance weekdays: a Thursday-only series reaches no further', () => {
    renderWeek([{ ...WEEKEND, recurrenceDays: ['Thu'] }], { defaultWeekStart: '2026-05-10' })
    // Thu 7 20:00 -> Sun 10 08:00 reaches into the week; the Fri 1 start day is not a Thursday.
    expect(counts(7)).toEqual([1, 0, 0, 0, 1, 1, 1])
    expect(chipsIn(0, /weekend shift/i)[0]).toHaveAccessibleName(/00:00.08:00/)
  })

  it('draws the continuation in a 3-day range', () => {
    renderWeek([WEEKEND], { defaultWeekStart: '2026-05-10', dayCount: 3 })
    // Sun 10, Mon 11, Tue 12.
    expect(counts(3)).toEqual([1, 1, 0])
  })

  it('draws the continuation in a date-aligned week starting Monday', () => {
    renderWeek([WEEKEND], { defaultWeekStart: '2026-05-11', weekAlign: 'date' })
    // Mon 11 (end of Fri 8's instance) .. Sun 17 (middle of Fri 15's).
    expect(counts(7)).toEqual([1, 0, 0, 0, 1, 1, 1])
    expect(chipsIn(0, /weekend shift/i)[0]).toHaveAccessibleName(/00:00.08:00/)
  })

  it('keeps a continuation read-only and selects the base event from it', async () => {
    const onSelectedEventIdsChange = vi.fn()
    const onEventMove = vi.fn()
    renderWeek([WEEKEND], {
      defaultWeekStart: '2026-05-10',
      onSelectedEventIdsChange,
      onEventMove,
      onEventEdit: vi.fn(),
      onEventDelete: vi.fn(),
    })
    const [sun] = chipsIn(0, /weekend shift/i)
    fireEvent.pointerDown(sun!, { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(sun!, { clientY: 160, clientX: 100 })
    fireEvent.pointerUp(sun!)
    expect(onEventMove).not.toHaveBeenCalled()
    fireEvent.click(sun!, { ctrlKey: true })
    expect(onSelectedEventIdsChange).toHaveBeenLastCalledWith(['wk'])
    await userEvent.click(sun!)
    expect(screen.queryByRole('button', { name: /^edit$/i })).not.toBeInTheDocument()
  })
})

describe('WeekCalendarView recurring continuation across a DST change (#382)', () => {
  const ORIGINAL_TZ = process.env['TZ']

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) delete process.env['TZ']
    else process.env['TZ'] = ORIGINAL_TZ
  })

  it('looks back by local days, so the spring-forward Sunday is drawn', () => {
    process.env['TZ'] = 'America/New_York'
    // Weekly Sat 20:00 -> Mon 08:00 from Sat 28 Feb; Sat 7 Mar's instance covers Sun 8 (23h).
    renderWeek(
      [
        {
          id: 'dst',
          title: 'Night watch',
          start: '2026-02-28T20:00:00',
          end: '2026-03-02T08:00:00',
          recurrenceDays: ['Sat'],
        },
      ],
      { defaultWeekStart: '2026-03-08' },
    )
    const cols = [0, 1, 2].map((col) => chipsIn(col, /night watch/i))
    expect(cols.map((c) => c.length)).toEqual([1, 1, 0])
    expect(cols[0]![0]).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
    expect(cols[1]![0]).toHaveAccessibleName(/00:00.08:00/)
  })
})

describe('WeekCalendarView middle-day continuation and the hour window (#424)', () => {
  // Mon 4 May 20:00 to Thu 7 May 08:00: Tue and Wed are middle days.
  const CONFERENCE: CalendarEvent = {
    id: 'conf',
    title: 'Conference',
    start: '2026-05-04T20:00:00',
    end: '2026-05-07T08:00:00',
  }
  const WINDOW = { hourStart: 8, hourCount: 10 } as const

  /** The hour gutter's labels, top to bottom. */
  function gutterLabels(): string[] {
    const grid = document.querySelector('[data-drag-cell]')!.parentElement!.parentElement!
    return Array.from(grid.firstElementChild!.querySelectorAll('[aria-hidden]')).map(
      (el) => el.textContent ?? '',
    )
  }

  function hours(from: number, to: number): string[] {
    return Array.from({ length: to - from }, (_, i) => `${String(from + i).padStart(2, '0')}:00`)
  }

  it('keeps hourStart / hourCount in a day view of a middle day, the strip cut at both edges', () => {
    renderWeek([CONFERENCE], { ...WINDOW, dayCount: 1, defaultWeekStart: '2026-05-05' })
    expect(gutterLabels()).toEqual(hours(8, 18))
    const [strip] = chipsIn(0, /conference/i)
    expect(strip).toHaveAccessibleName(/, continues all day ?, \w+day, \w+ \d+$/)
    expect(box(strip!)).toEqual({ top: 0, height: 100 })
    expect(across(strip!)).toEqual(STRIP)
    expect(strip!.parentElement).toHaveClass('rounded-t-none', 'rounded-b-none')
  })

  it('keeps the window across a view of only middle days', () => {
    renderWeek([{ ...CONFERENCE, end: '2026-05-09T08:00:00' }], {
      ...WINDOW,
      dayCount: 4,
      defaultWeekStart: '2026-05-05',
    })
    expect(gutterLabels()).toEqual(hours(8, 18))
    for (const col of [0, 1, 2, 3]) {
      const [strip] = chipsIn(col, /conference/i)
      expect(box(strip!)).toEqual({ top: 0, height: 100 })
      expect(strip!.parentElement).toHaveClass('rounded-t-none', 'rounded-b-none')
    }
  })

  it("still grows for the day's own events, and the strip spans the grown window", () => {
    renderWeek(
      [
        CONFERENCE,
        { id: 'run', title: 'Run', start: '2026-05-05T06:30:00', end: '2026-05-05T07:00:00' },
      ],
      { ...WINDOW, dayCount: 1, defaultWeekStart: '2026-05-05' },
    )
    expect(gutterLabels()).toEqual(hours(6, 18))
    const [strip] = chipsIn(0, /conference/i)
    expect(box(strip!)).toEqual({ top: 0, height: 100 })
    expect(strip!.parentElement).toHaveClass('rounded-t-none', 'rounded-b-none')
  })

  it('lets the first and last pieces grow the window, as before, so the strip there is uncut', () => {
    renderWeek([CONFERENCE], { ...WINDOW, dayCount: 4, defaultWeekStart: '2026-05-04' })
    // Mon's first piece runs 20:00-24:00, Thu's last piece 00:00-08:00: the window is the whole day.
    expect(gutterLabels()).toEqual(hours(0, 24))
    const [tue] = chipsIn(1, /conference/i)
    expect(box(tue!)).toEqual({ top: 0, height: 100 })
    expect(tue!.parentElement).not.toHaveClass('rounded-t-none')
    expect(tue!.parentElement).not.toHaveClass('rounded-b-none')
  })

  it('cuts only the edge the window leaves out when the first piece grows the end', () => {
    renderWeek([{ ...CONFERENCE, end: '2026-05-07T10:00:00' }], {
      ...WINDOW,
      dayCount: 2,
      defaultWeekStart: '2026-05-04',
    })
    // Mon 20:00-24:00 grows the end to midnight; nothing grows the start past 8.
    expect(gutterLabels()).toEqual(hours(8, 24))
    const [tue] = chipsIn(1, /conference/i)
    expect(box(tue!)).toEqual({ top: 0, height: 100 })
    expect(tue!.parentElement).toHaveClass('rounded-t-none')
    expect(tue!.parentElement).not.toHaveClass('rounded-b-none')
  })
})
