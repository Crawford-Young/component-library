import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarDayCount } from './week-calendar-view'

/*
 * #436: the view's scroll frame cuts the right side of a selected chip's ring (it sits outside
 * the chip) where the chip reaches the frame's right edge, so the view redraws that side inside
 * the chip: a ring-colour bar on its `::before` (Highlight in forced colours).
 */

const BAR = ['before:absolute', 'before:right-0', 'before:bg-ring']
const FORCED_BAR = ['forced-colors:before:right-0.5', 'forced-colors:before:bg-[color:Highlight]']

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
  props: { readonly date?: Date; readonly dayCount?: WeekCalendarDayCount } = {},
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
  return [...BAR, ...FORCED_BAR].filter((c) => el.classList.contains(c))
}

describe('WeekCalendarView selected chip at the right edge (#436)', () => {
  it('draws the bar on a selected chip running to the last column’s right edge', () => {
    renderView([sync], ['sync'])
    expect(chip(/^team sync/i)).toHaveClass(...BAR, ...FORCED_BAR)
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
    expect(rightChip).toHaveClass(...BAR, ...FORCED_BAR)
  })

  it('draws none in a column before the last, whose right edge the frame does not cut', () => {
    renderView([{ ...sync, start: '2026-05-08T13:30:00', end: '2026-05-08T14:30:00' }], ['sync'])
    expect(barOf(chip(/^team sync/i))).toEqual([])
  })

  it('draws it in a one-day view, whose only column is the last', () => {
    renderView([{ ...sync, start: '2026-05-04T13:30:00', end: '2026-05-04T14:30:00' }], ['sync'], {
      date: new Date(2026, 4, 4),
      dayCount: 1,
    })
    expect(chip(/^team sync/i)).toHaveClass(...BAR, ...FORCED_BAR)
  })
})
