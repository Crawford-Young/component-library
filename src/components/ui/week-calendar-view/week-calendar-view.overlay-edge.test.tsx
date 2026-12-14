import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

/* #287: a chip drawn over another event has a 1px edge in the page background colour. */

const EDGE_CLASSES = ['outline', 'outline-1', 'outline-background']

const host: CalendarEvent = {
  id: 'host',
  title: 'Studio block',
  start: '2026-05-04T08:30:00',
  end: '2026-05-04T17:00:00',
}
const nested: CalendarEvent = {
  id: 'nested',
  title: 'Water',
  start: '2026-05-04T10:00:00',
  end: '2026-05-04T10:15:00',
}

function renderView(events: CalendarEvent[]): void {
  render(
    <WeekCalendarView
      defaultWeekStart="2026-05-03"
      events={events}
      hourStart={8}
      hourCount={10}
      hourHeight={56}
    />,
  )
}

function chip(name: RegExp): HTMLElement {
  return screen.getByRole('button', { name }).parentElement!
}

/** The overlay edge classes `el` carries. Exact tokens: a chip also carries focus outline classes. */
function edgeOf(el: HTMLElement): string[] {
  return EDGE_CLASSES.filter((c) => el.classList.contains(c))
}

describe('WeekCalendarView overlay edge (#287)', () => {
  it('gives the chip drawn over another event the edge, and not its host', () => {
    renderView([host, nested])
    expect(chip(/^water/i)).toHaveClass(...EDGE_CLASSES)
    expect(edgeOf(chip(/^studio block/i))).toEqual([])
  })

  it('gives the edge with a colorHex too', () => {
    renderView([
      { ...host, colorHex: '#039BE5' },
      { ...nested, colorHex: '#039BE5' },
    ])
    expect(chip(/^water/i)).toHaveClass(...EDGE_CLASSES)
  })

  it('drops the edge in forced colours, where the chip draws its own 1px edge (#426)', () => {
    renderView([host, nested])
    // Width 0, not `outline-none` (a transparent 2px outline in Tailwind 3, repainted there).
    expect(chip(/^water/i)).toHaveClass('forced-colors:outline-0')
    expect(chip(/^studio block/i)).not.toHaveClass('forced-colors:outline-0')
  })

  it('leaves side-by-side chips without an edge', () => {
    renderView([
      { ...host, end: '2026-05-04T10:00:00' },
      { ...nested, start: '2026-05-04T08:30:00' },
    ])
    expect(edgeOf(chip(/^water/i))).toEqual([])
    expect(edgeOf(chip(/^studio block/i))).toEqual([])
  })
})
