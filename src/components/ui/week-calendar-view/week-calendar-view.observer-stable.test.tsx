import type * as React from 'react'
import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

/* #374: an event edit leaves the title-fit ResizeObserver connected. */

const COLUMN_PX = 37
const constructed = vi.fn()
const disconnect = vi.fn()

beforeEach(() => {
  constructed.mockClear()
  disconnect.mockClear()
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => COLUMN_PX)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor() {
        constructed()
      }
      observe(): void {}
      disconnect = disconnect
    },
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function view(first: string, token: number): React.ReactElement {
  return <WeekCalendarView defaultWeekStart="2026-05-03" events={pair(first)} resyncToken={token} />
}

function pair(first: string): CalendarEvent[] {
  return [
    { id: 'a', title: first, start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
    { id: 'b', title: 'Gym', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
  ]
}

describe('WeekCalendarView title-fit observer (#374)', () => {
  it('is not recreated or disconnected when an event is edited', () => {
    const { rerender } = render(view('Run', 0))
    expect(constructed).toHaveBeenCalledTimes(1)
    rerender(view('Jog', 1))
    rerender(view('🏃 Jog', 2))
    expect(constructed).toHaveBeenCalledTimes(1)
    expect(disconnect).not.toHaveBeenCalled()
  })
})
