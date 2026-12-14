import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarDayCount } from './week-calendar-view'

/*
 * #436: the view's scroll frame cuts the side of a selected chip's ring (it sits outside the
 * chip) where the chip reaches the frame's edge: the right edge in the last column, the bottom
 * edge at the end of the grid. The view redraws that side inside the chip on its `::before`, one
 * box for both sides: a ring-colour border (Highlight in forced colours) with a page-colour
 * stripe each side of it (#439), painted under the chip's text (the root isolates, the box sits
 * at a negative z-index) and, while the trigger has focus, inside the focus bands on every side.
 */

const FOCUSED = 'has-[>button:focus-visible]:'
const BAR = [
  'isolate',
  'before:absolute',
  'before:inset-0',
  'before:-z-10',
  'before:border-ring',
  `${FOCUSED}before:inset-[3px]`,
  'forced-colors:before:border-[color:Highlight]',
]
const RIGHT = [
  'before:right-px',
  'before:border-r-2',
  `${FOCUSED}before:right-[4px]`,
  'forced-colors:before:right-0.5',
  `forced-colors:${FOCUSED}before:right-[3px]`,
]
const BOTTOM = [
  'before:bottom-px',
  'before:border-b-2',
  `${FOCUSED}before:bottom-[4px]`,
  'forced-colors:before:bottom-0.5',
  `forced-colors:${FOCUSED}before:bottom-[3px]`,
]
/** The page-colour stripes: an inset and an outset shadow on each cut side. */
const STRIPE = 'rgb(var(--background))'
const RIGHT_STRIPES = `before:[box-shadow:inset_-1px_0_${STRIPE},1px_0_${STRIPE}]`
const BOTTOM_STRIPES = `before:[box-shadow:inset_0_-1px_${STRIPE},0_1px_${STRIPE}]`
const CORNER_STRIPES = `before:[box-shadow:inset_-1px_-1px_${STRIPE},1px_0_${STRIPE},0_1px_${STRIPE},1px_1px_${STRIPE}]`

const sync: CalendarEvent = {
  id: 'sync',
  title: 'Team sync',
  start: '2026-05-09T13:30:00',
  end: '2026-05-09T14:30:00',
}
const review: CalendarEvent = {
  id: 'review',
  title: 'Code review',
  start: '2026-05-09T13:30:00',
  end: '2026-05-09T14:30:00',
}

function renderView(
  events: CalendarEvent[],
  selected: readonly string[],
  props: {
    readonly date?: Date
    readonly dayCount?: WeekCalendarDayCount
    readonly fixedWindow?: boolean
  } = {},
): void {
  render(
    <WeekCalendarView
      defaultWeekStart="2026-05-03"
      events={events}
      hourStart={8}
      hourCount={10}
      hourHeight={56}
      selectedEventIds={selected}
      {...props}
    />,
  )
}

function chip(name: RegExp): HTMLElement {
  return screen.getByRole('button', { name }).parentElement!
}

/** The bar classes `el` carries. Exact tokens: a chip carries other `before:` classes too. */
function barOf(el: HTMLElement): string[] {
  return [...BAR, ...RIGHT, ...BOTTOM, RIGHT_STRIPES, BOTTOM_STRIPES, CORNER_STRIPES].filter((c) =>
    el.classList.contains(c),
  )
}

/** An event on `day` (`YYYY-MM-DD`) from `from` to `to` (`HH:MM`). */
function on(event: CalendarEvent, day: string, from: string, to: string): CalendarEvent {
  return { ...event, start: `${day}T${from}:00`, end: `${day}T${to}:00` }
}

describe('WeekCalendarView selected chip at the right edge (#436)', () => {
  it('draws the bar on a selected chip running to the last column’s right edge', () => {
    renderView([sync], ['sync'])
    expect(barOf(chip(/^team sync/i))).toEqual([...BAR, ...RIGHT, RIGHT_STRIPES])
  })

  it('draws none on the same chip unselected', () => {
    renderView([sync], [])
    expect(barOf(chip(/^team sync/i))).toEqual([])
  })

  it('draws it only on the chip that reaches the edge, of two side by side', () => {
    renderView([sync, review], ['sync', 'review'])
    // `left` is `calc(<share>% + 1px)`.
    const share = (el: HTMLElement): number => Number(/[\d.]+/.exec(el.style.left)![0])
    const [leftChip, rightChip] = [chip(/^team sync/i), chip(/^code review/i)].sort(
      (a, b) => share(a) - share(b),
    )
    expect(share(leftChip!)).toBe(0)
    expect(barOf(leftChip!)).toEqual([])
    expect(barOf(rightChip!)).toEqual([...BAR, ...RIGHT, RIGHT_STRIPES])
  })

  it('draws none in a column before the last, whose right edge the frame does not cut', () => {
    renderView([on(sync, '2026-05-08', '13:30', '14:30')], ['sync'])
    expect(barOf(chip(/^team sync/i))).toEqual([])
  })

  it('draws it in a one-day view, whose only column is the last', () => {
    renderView([on(sync, '2026-05-04', '13:30', '14:30')], ['sync'], {
      date: new Date(2026, 4, 4),
      dayCount: 1,
    })
    expect(barOf(chip(/^team sync/i))).toEqual([...BAR, ...RIGHT, RIGHT_STRIPES])
  })
})

describe('WeekCalendarView selected chip at the grid’s end', () => {
  it('draws the bottom bar on a selected chip ending where the grid ends', () => {
    renderView([on(sync, '2026-05-08', '17:00', '18:00')], ['sync'])
    expect(barOf(chip(/^team sync/i))).toEqual([...BAR, ...BOTTOM, BOTTOM_STRIPES])
  })

  it('draws none on the same chip unselected', () => {
    renderView([on(sync, '2026-05-08', '17:00', '18:00')], [])
    expect(barOf(chip(/^team sync/i))).toEqual([])
  })

  it('draws none on a chip ending before the grid’s end', () => {
    renderView([on(sync, '2026-05-08', '16:00', '17:45')], ['sync'])
    expect(barOf(chip(/^team sync/i))).toEqual([])
  })

  it('follows the grid as it grows to hold a later event', () => {
    renderView(
      [on(sync, '2026-05-08', '17:00', '18:00'), on(review, '2026-05-07', '18:00', '19:00')],
      ['sync', 'review'],
    )
    expect(barOf(chip(/^team sync/i))).toEqual([])
    expect(barOf(chip(/^code review/i))).toEqual([...BAR, ...BOTTOM, BOTTOM_STRIPES])
  })

  it('draws it on a chip a fixed window cuts at the grid’s end, with nothing below the grid', () => {
    renderView([on(sync, '2026-05-08', '17:00', '20:00')], ['sync'], { fixedWindow: true })
    expect(document.querySelector('[data-sleep-zone-row="after"]')).toBeNull()
    expect(barOf(chip(/^team sync/i))).toEqual([...BAR, ...BOTTOM, BOTTOM_STRIPES])
  })

  it('draws no bottom bar where a fixed window’s after-row follows the grid in the frame', () => {
    // An event wholly after the window is listed in a row below the grid, which the frame scrolls
    // to: the grid's end is not the frame's, so the ring's own bottom side shows.
    renderView(
      [on(sync, '2026-05-09', '17:00', '20:00'), on(review, '2026-05-07', '19:00', '20:00')],
      ['sync'],
      { fixedWindow: true },
    )
    expect(document.querySelector('[data-sleep-zone-row="after"]')).not.toBeNull()
    expect(barOf(chip(/^team sync/i))).toEqual([...BAR, ...RIGHT, RIGHT_STRIPES])
  })

  it('draws both sides on a chip at the right edge and the grid’s end', () => {
    renderView([on(sync, '2026-05-09', '17:00', '18:00')], ['sync'])
    expect(barOf(chip(/^team sync/i))).toEqual([...BAR, ...RIGHT, ...BOTTOM, CORNER_STRIPES])
  })
})
