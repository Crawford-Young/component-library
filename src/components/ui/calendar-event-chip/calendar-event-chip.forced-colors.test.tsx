import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CalendarEventChip, type CalendarEvent } from './calendar-event-chip'

const event: CalendarEvent = {
  id: 'e1',
  title: 'Team standup',
  start: '2026-05-05T10:00:00.000Z',
  end: '2026-05-05T11:00:00.000Z',
  color: 'default',
}

/** The forced-colours edge: a `::after` over the root's border box, no layout space taken. */
const EDGE = [
  "forced-colors:after:content-['']",
  'forced-colors:after:pointer-events-none',
  'forced-colors:after:absolute',
  'forced-colors:after:inset-0',
  'forced-colors:after:rounded-[inherit]',
  'forced-colors:after:border',
  'forced-colors:after:border-[color:CanvasText]',
]

describe('CalendarEventChip forced colours (#426)', () => {
  it('draws a 1px CanvasText edge over its root there, and none otherwise', () => {
    render(<CalendarEventChip event={event} style={{}} />)
    const root = screen.getByRole('button', { name: /^team standup/i }).parentElement!
    expect(root).toHaveClass('relative', ...EDGE)
    // A real border took 2px from every line box, cutting #345 two-line chips.
    expect(root).not.toHaveClass('border', 'forced-colors:border', 'forced-colors:px-[3px]')
  })

  it('leaves the resting lock where it is in normal colours', () => {
    render(<CalendarEventChip event={{ ...event, locked: true }} style={{}} />)
    const root = screen.getByRole('button', { name: /^team standup/i }).parentElement!
    const lock = root.querySelector('span[aria-hidden].absolute')!
    expect(lock).toHaveClass('right-0', 'top-0')
    expect(lock.className).not.toMatch(/forced-colors:/)
  })
})
