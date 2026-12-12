import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

/* #277: `colorHex` reaches the timed chip, the all-day row and every drag ghost. */

const WEEK_START = '2026-05-03'

const timed: CalendarEvent = {
  id: 't1',
  title: 'Imported sync',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T10:00:00',
  color: 'blue',
  colorHex: '#F6BF26',
}

const allDay: CalendarEvent = {
  id: 'a1',
  title: 'Imported holiday',
  start: '2026-05-05T00:00:00',
  end: '2026-05-05T23:59:59',
  allDay: true,
  color: 'blue',
  colorHex: '#616161',
}

afterEach(() => {
  vi.restoreAllMocks()
})

function renderView(events: CalendarEvent[], props: Record<string, unknown> = {}): void {
  render(
    <WeekCalendarView
      defaultWeekStart={WEEK_START}
      events={events}
      hourStart={8}
      hourCount={14}
      hourHeight={56}
      {...props}
    />,
  )
}

function ghosts(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-testid="ghost-event"]'))
}

describe('WeekCalendarView colorHex (#277)', () => {
  it('paints the timed chip', () => {
    renderView([timed])
    const chip = screen.getByRole('button', { name: /imported sync/i }).parentElement!
    expect(chip).toHaveStyle({ backgroundColor: '#f6bf26', color: '#000000' })
  })

  it('paints the all-day row item with the readable text colour', () => {
    renderView([allDay])
    const item = screen.getByLabelText('Imported holiday')
    expect(item).toHaveStyle({ backgroundColor: '#616161', color: '#ffffff' })
  })

  it('an invalid colorHex leaves the all-day item on its variant', () => {
    renderView([{ ...allDay, colorHex: 'grey' }])
    const item = screen.getByLabelText('Imported holiday')
    expect(item).toHaveClass('bg-blue-600')
    expect(item.style.backgroundColor).toBe('')
  })

  it('the move ghost carries the custom colour', () => {
    renderView([timed], { onEventMove: vi.fn() })
    const chip = screen.getByRole('button', { name: /imported sync/i })
    fireEvent.pointerDown(chip, { pointerId: 1, clientX: 100, clientY: 100 })
    // Past the drag slop, so the move engages.
    fireEvent.pointerMove(chip, { pointerId: 1, clientX: 100, clientY: 120 })
    expect(ghosts().length).toBeGreaterThan(0)
    for (const ghost of ghosts()) {
      expect(ghost).toHaveStyle({ backgroundColor: '#f6bf26', color: '#000000' })
    }
  })

  it('the resize-end ghost carries the custom colour', () => {
    renderView([timed], { onEventResize: vi.fn() })
    fireEvent.pointerDown(document.querySelector('[data-resize="end"]')!, { pointerId: 1 })
    expect(ghosts()[0]).toHaveStyle({ backgroundColor: '#f6bf26' })
  })

  it('the resize-start ghost carries the custom colour', () => {
    renderView([timed], { onEventResize: vi.fn() })
    fireEvent.pointerDown(document.querySelector('[data-resize="start"]')!, { pointerId: 1 })
    expect(ghosts()[0]).toHaveStyle({ backgroundColor: '#f6bf26' })
  })

  it('the recurrence-select ghost carries the custom colour', () => {
    renderView([timed], { onEventMove: vi.fn(), onEventEdit: vi.fn() })
    const chip = screen.getByRole('button', { name: /imported sync/i })
    fireEvent.pointerDown(chip, { pointerId: 1, clientX: 100, clientY: 200, shiftKey: true })
    expect(ghosts()[0]).toHaveStyle({ backgroundColor: '#f6bf26' })
    expect(ghosts()[0]!.textContent).toContain('Recur')
  })
})
