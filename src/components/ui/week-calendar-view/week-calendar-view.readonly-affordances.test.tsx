import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from '@/components/ui/week-calendar-view'

// #563: a chip's drag affordances (grab cursor, resize strips) gate on the view-level handler
// that would receive the drag, like vis-W1's chip actions.
const EVENT: CalendarEvent = {
  id: 'ro',
  title: 'Review',
  start: '2026-05-04T10:00:00',
  end: '2026-05-04T11:00:00',
}

function renderWeek(props: Partial<React.ComponentProps<typeof WeekCalendarView>> = {}): void {
  render(
    <WeekCalendarView
      defaultWeekStart="2026-05-04"
      events={[EVENT]}
      hourStart={0}
      hourCount={24}
      {...props}
    />,
  )
}

function chip(): HTMLElement {
  return screen.getByRole('button', { name: /review/i })
}

describe('WeekCalendarView read-only chip affordances (#563)', () => {
  it('a view with no move/resize/edit handlers shows no grab cursor and no resize strips', () => {
    renderWeek()
    expect(chip().className).not.toContain('cursor-grab')
    expect(document.querySelector('[data-resize]')).toBeNull()
  })

  it('onEventMove alone gives the grab cursor but no resize strips', () => {
    renderWeek({ onEventMove: vi.fn() })
    expect(chip().className).toContain('cursor-grab')
    expect(document.querySelector('[data-resize]')).toBeNull()
  })

  it('onEventResize alone gives both resize strips but no grab cursor', () => {
    renderWeek({ onEventResize: vi.fn() })
    expect(chip().className).not.toContain('cursor-grab')
    expect(document.querySelector('[data-resize="start"]')).not.toBeNull()
    expect(document.querySelector('[data-resize="end"]')).not.toBeNull()
  })

  it('both handlers wired keep the grab cursor and the strips', () => {
    renderWeek({ onEventMove: vi.fn(), onEventResize: vi.fn() })
    expect(chip().className).toContain('cursor-grab')
    expect(document.querySelectorAll('[data-resize]')).toHaveLength(2)
  })

  it('onEventEdit alone shows no grab cursor (a plain drag cannot move it, #575)', () => {
    renderWeek({ onEventEdit: vi.fn() })
    expect(document.querySelector('[data-resize]')).toBeNull()
    expect(chip().className).not.toContain('cursor-grab')
  })

  it('onEventEdit with onEventMove keeps the grab cursor', () => {
    renderWeek({ onEventEdit: vi.fn(), onEventMove: vi.fn() })
    expect(chip().className).toContain('cursor-grab')
  })
})
