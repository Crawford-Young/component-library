import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from './week-calendar-view'

// #466: a consumer id may equal an id the view generates for a piece (`x:overflow:<date>` on a
// multi-day `x`'s later day, `x:recur:<date>` on a series instance). Since #460 actions resolve
// by the piece object; the React keys and the hover-shrink state must not collide either. The
// week of Sun 3 May 2026.
const WEEK = '2026-05-03'

/** `x` runs overnight into Monday 4, where the view draws its `x:overflow:2026-05-04` piece. */
const OVERNIGHT: CalendarEvent = {
  id: 'x',
  title: 'Night shift',
  start: '2026-05-03T20:00:00',
  end: '2026-05-04T08:00:00',
}
/** A consumer event on Monday 4 under the id of `OVERNIGHT`'s generated piece there. */
const NAMESAKE: CalendarEvent = {
  id: 'x:overflow:2026-05-04',
  title: 'Planning',
  start: '2026-05-04T10:00:00',
  end: '2026-05-04T11:00:00',
}

let consoleError: MockInstance<typeof console.error>

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

/** Every console.error React logged about two siblings sharing a key. */
function duplicateKeyErrors(): unknown[][] {
  return consoleError.mock.calls.filter((args) =>
    args.some((arg) => typeof arg === 'string' && /same key/.test(arg)),
  )
}

function renderView(
  evts: CalendarEvent[],
  extra: Partial<WeekCalendarViewProps> = {},
): ReturnType<typeof render> {
  return render(<WeekCalendarView defaultWeekStart={WEEK} events={evts} {...extra} />)
}

const chipRoot = (name: RegExp): HTMLElement =>
  screen.getByRole('button', { name }).parentElement as HTMLElement

describe('WeekCalendarView consumer id equal to a generated piece id (#466)', () => {
  it('draws both grid chips with no duplicate-key warning', () => {
    renderView([OVERNIGHT, NAMESAKE])
    expect(screen.getAllByRole('button', { name: /^Night shift/ })).toHaveLength(2)
    expect(screen.getByRole('button', { name: /^Planning/ })).toBeInTheDocument()
    expect(duplicateKeyErrors()).toEqual([])
  })

  it('hover-shrinks only the chip whose edge is hovered', () => {
    renderView([OVERNIGHT, NAMESAKE], { onEventCreate: vi.fn(), hoverShrinkCreate: true })
    const namesake = chipRoot(/^Planning/)
    const pieces = screen
      .getAllByRole('button', { name: /^Night shift/ })
      .map((b) => b.parentElement as HTMLElement)
    const full = namesake.style.width
    fireEvent.pointerEnter(namesake.querySelector('[data-hover-edge]')!, {
      pointerType: 'mouse',
      pointerId: 1,
    })
    expect(chipRoot(/^Planning/).style.width).not.toBe(full)
    for (const piece of pieces) expect(piece.style.width).toBe(full)
  })

  it('keeps the shrink on its chip across a re-render with new event objects', () => {
    const view = renderView([OVERNIGHT, NAMESAKE], {
      onEventCreate: vi.fn(),
      hoverShrinkCreate: true,
    })
    const full = chipRoot(/^Planning/).style.width
    fireEvent.pointerEnter(chipRoot(/^Planning/).querySelector('[data-hover-edge]')!, {
      pointerType: 'mouse',
      pointerId: 1,
    })
    const shrunk = chipRoot(/^Planning/).style.width
    view.rerender(
      <WeekCalendarView
        defaultWeekStart={WEEK}
        events={[{ ...OVERNIGHT }, { ...NAMESAKE }]}
        onEventCreate={vi.fn()}
        hoverShrinkCreate
        resyncToken={1}
      />,
    )
    expect(chipRoot(/^Planning/).style.width).toBe(shrunk)
    expect(shrunk).not.toBe(full)
  })

  it('draws both whole-day strips with no duplicate-key warning', () => {
    // `y`'s middle day Monday 4 is a whole-day piece `y:overflow:2026-05-04`; so is the namesake.
    renderView([
      { id: 'y', title: 'Trip', start: '2026-05-03T20:00:00', end: '2026-05-05T08:00:00' },
      {
        id: 'y:overflow:2026-05-04',
        title: 'Retreat',
        start: '2026-05-04T00:00:00',
        end: '2026-05-05T09:00:00',
      },
    ])
    expect(
      screen.getByRole('button', { name: /^Trip.*continues all day ?, \w+day, May \d+$/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /^Retreat.*continues all day ?, \w+day, May \d+$/ }),
    ).toBeInTheDocument()
    expect(duplicateKeyErrors()).toEqual([])
  })

  it('lists both in the continuation summary with no duplicate-key warning', async () => {
    renderView([
      { id: 'c1', title: 'Conference', start: '2026-05-04T20:00:00', end: '2026-05-07T08:00:00' },
      { id: 'c2', title: 'Retreat', start: '2026-05-04T18:00:00', end: '2026-05-08T09:00:00' },
      { id: 'c3', title: 'Road trip', start: '2026-05-03T22:00:00', end: '2026-05-06T07:00:00' },
      {
        id: 'c1:overflow:2026-05-05',
        title: 'Namesake',
        start: '2026-05-05T00:00:00',
        end: '2026-05-06T08:00:00',
      },
    ])
    await userEvent.click(screen.getByRole('button', { name: '4 events continue on Tuesday 5' }))
    const list = screen.getByRole('dialog', { name: 'Tuesday 5, continuing all day' })
    expect(list.querySelectorAll('li')).toHaveLength(4)
    expect(duplicateKeyErrors()).toEqual([])
  })

  it('lists both behind a sleep-zone marker with no duplicate-key warning', async () => {
    renderView(
      [
        { id: 's', title: 'Red-eye', start: '2026-05-03T22:00:00', end: '2026-05-04T06:00:00' },
        {
          id: 's:overflow:2026-05-04',
          title: 'Dawn swim',
          start: '2026-05-04T06:30:00',
          end: '2026-05-04T07:00:00',
        },
      ],
      {
        dayWindows: Array.from({ length: 7 }, () => ({ wake: 9, sleep: 17 })),
        fixedWindow: true,
      },
    )
    await userEvent.click(screen.getByRole('button', { name: /^2 while asleep/ }))
    expect(screen.getByRole('dialog').querySelectorAll('li')).toHaveLength(2)
    expect(duplicateKeyErrors()).toEqual([])
  })

  it('draws a series instance and its all-day namesake with no duplicate-key warning', () => {
    renderView([
      {
        id: 'z',
        title: 'Holiday',
        start: '2026-05-03T00:00:00',
        end: '2026-05-04T00:00:00',
        allDay: true,
        recurrenceDays: ['Sun', 'Mon'],
      },
      {
        id: 'z:recur:2026-05-04',
        title: 'Offsite',
        start: '2026-05-04T00:00:00',
        end: '2026-05-05T00:00:00',
        allDay: true,
      },
    ])
    expect(screen.getAllByLabelText(/^Holiday, /)).toHaveLength(2)
    expect(screen.getByLabelText(/^Offsite, /)).toBeInTheDocument()
    expect(duplicateKeyErrors()).toEqual([])
  })
})
