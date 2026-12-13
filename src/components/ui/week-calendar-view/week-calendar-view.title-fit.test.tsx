import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

/* #367: the narrow-cascade title floor follows the chip's font size and its title's claim. */

/** A phone column; under two thirds of it, the floor decides the overlay's width. */
const PHONE_COLUMN_PX = 37
/** Wide enough for a 16px chip's floor, yet under its halves. */
const LARGE_TEXT_COLUMN_PX = 55
/** Side padding (8px) and the gap (2px) less the 4px reach: what the claim needs around it. */
const AROUND_CLAIM_PX = 6

let fontSize = '10px'
let columnPx = PHONE_COLUMN_PX

beforeEach(() => {
  // happy-dom has no layout: every element reports this width, and only the view reads it.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => columnPx)
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) =>
    el.classList.contains('pointer-events-auto')
      ? ({ fontSize } as CSSStyleDeclaration)
      : real(el, pseudo),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  fontSize = '10px'
  columnPx = PHONE_COLUMN_PX
})

function pair(first: string, second: string): CalendarEvent[] {
  return [
    { id: 'a', title: first, start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
    { id: 'b', title: second, start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
  ]
}

/** The overlay's width as a share of the column, from its style. */
function overlayShare(title: string): number {
  const root = screen.getByRole('button', { name: new RegExp(`^${title}`, 'u') }).parentElement!
  return (Number.parseFloat(/calc\(([\d.]+)%/.exec(root.style.width)![1]!) / 100) * columnPx
}

function renderPair(events: CalendarEvent[]): void {
  render(<WeekCalendarView defaultWeekStart="2026-05-03" events={events} />)
}

describe('WeekCalendarView title-fit floor (#367)', () => {
  it('is 28px for letter titles in 10px text', () => {
    renderPair(pair('Run', 'Gym'))
    expect(overlayShare('Gym')).toBeCloseTo(28, 5)
  })

  it('grows with the chip font size: 2.15em plus the padding and gap', () => {
    fontSize = '16px'
    columnPx = LARGE_TEXT_COLUMN_PX
    renderPair(pair('Run', 'Gym'))
    expect(overlayShare('Gym')).toBeCloseTo(Math.ceil(2.15 * 16 + AROUND_CLAIM_PX), 5)
  })

  it('claims 2.4em where a title starts with an emoji', () => {
    renderPair(pair('Run', '🏃 Gym'))
    expect(overlayShare('🏃')).toBeCloseTo(Math.ceil(2.4 * 10 + AROUND_CLAIM_PX), 5)
  })

  it('falls back to 28px where the font size cannot be read', () => {
    fontSize = ''
    renderPair(pair('Run', 'Gym'))
    expect(overlayShare('Gym')).toBeCloseTo(28, 5)
  })
})
