import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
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

  describe('selection (#431)', () => {
    /** Outside the box, as the normal-colours ring: 2px of Highlight, 1px off the edge. */
    const SELECTED = [
      'forced-colors:outline',
      'forced-colors:outline-2',
      'forced-colors:outline-offset-1',
      'forced-colors:outline-[color:Highlight]',
    ]
    /** With the trigger focused, the outline stays the selection and the edge thickens instead. */
    const SELECTED_FOCUSED = [
      'forced-colors:has-[>button:focus-visible]:outline-offset-1',
      'forced-colors:has-[>button:focus-visible]:outline-[color:Highlight]',
      'forced-colors:has-[>button:focus-visible]:after:border-2',
    ]
    /** The unselected focus outline: CanvasText (forced from transparent), 2px inside the edge. */
    const FOCUS_INSIDE = [
      'forced-colors:has-[>button:focus-visible]:outline-transparent',
      'forced-colors:has-[>button:focus-visible]:-outline-offset-2',
    ]
    const root = (): HTMLElement =>
      screen.getByRole('button', { name: /^team standup/i }).parentElement!

    it('a selected chip draws a Highlight outline outside its edge there', () => {
      render(<CalendarEventChip event={event} style={{}} selected />)
      expect(root()).toHaveClass(...SELECTED, ...SELECTED_FOCUSED, ...EDGE)
      expect(root()).not.toHaveClass(...FOCUS_INSIDE)
    })

    it('an unselected chip draws none, and keeps its focus outline inside the edge', () => {
      render(<CalendarEventChip event={event} style={{}} />)
      for (const cls of [...SELECTED, ...SELECTED_FOCUSED]) expect(root()).not.toHaveClass(cls)
      expect(root()).toHaveClass(...FOCUS_INSIDE)
    })

    it('outranks an overlay chip’s forced-colours outline-0, keeping its normal outline', () => {
      render(
        <CalendarEventChip
          event={event}
          style={{}}
          selected
          className="outline outline-1 outline-background forced-colors:outline-0"
        />,
      )
      expect(root()).toHaveClass(...SELECTED, 'outline-1', 'outline-background')
      expect(root()).not.toHaveClass('forced-colors:outline-0')
    })
  })

  it('fills a focused cluster button with Canvas there, so its ring covers the edge (#432)', () => {
    const handlers = {
      onEdit: vi.fn(),
      onDelete: vi.fn(),
      onToggleComplete: vi.fn(),
      onToggleLock: vi.fn(),
    }
    render(<CalendarEventChip event={{ ...event, completable: true }} style={{}} {...handlers} />)
    const buttons = [
      screen.getByRole('button', { name: 'Quick edit' }),
      screen.getByRole('button', { name: 'Quick delete' }),
      screen.getByRole('checkbox', { name: 'Mark complete' }),
      screen.getByRole('button', { name: 'Lock event' }),
    ]
    for (const button of buttons) {
      expect(button).toHaveClass('forced-colors:focus-visible:bg-[color:Canvas]')
      // Only on focus, so the edge still shows behind a resting lock; never in normal colours.
      expect(button.className).not.toMatch(/(^|\s)(forced-colors:)?bg-/)
    }
  })

  it('leaves the resting lock where it is in normal colours', () => {
    render(<CalendarEventChip event={{ ...event, locked: true }} style={{}} />)
    const root = screen.getByRole('button', { name: /^team standup/i }).parentElement!
    const lock = root.querySelector('span[aria-hidden].absolute')!
    expect(lock).toHaveClass('right-0', 'top-0')
    expect(lock.className).not.toMatch(/forced-colors:/)
  })
})
