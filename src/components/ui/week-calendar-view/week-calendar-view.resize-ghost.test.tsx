import { fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GhostEventProps } from './ghost-event'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from '@/components/ui/week-calendar-view'

// #387: a resize ghost draws the instants a release would commit (fractional slots), including an
// unmoved press and a sub-slot event. Slots are read from the GhostEvent props, in 15-min units.
const ghostProps: GhostEventProps[] = []
vi.mock('./ghost-event', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./ghost-event')>()
  return {
    ...actual,
    GhostEvent: (props: GhostEventProps) => {
      ghostProps.push(props)
      return actual.GhostEvent(props)
    },
  }
})

const SLOT_PX = 14

function slotY(slot: number): number {
  return slot * SLOT_PX + 1
}

function ev(start: string, end: string): CalendarEvent {
  return { id: 'r', title: 'Review', start, end }
}

function handle(edge: 'start' | 'end'): Element {
  return document.querySelector(`[data-resize="${edge}"]`) as Element
}

// Presses the handle at pressSlot, optionally moves to moveSlot, and returns the last ghost drawn
// plus the event a release commits (undefined when nothing is committed).
function resize(
  event: CalendarEvent,
  edge: 'start' | 'end',
  pressSlot: number,
  moveSlot?: number,
  weekStart = '2026-05-04',
): { ghost: [number, number]; committed: CalendarEvent | undefined } {
  ghostProps.length = 0
  const onEventResize = vi.fn()
  render(
    <WeekCalendarView
      defaultWeekStart={weekStart}
      events={[event]}
      hourStart={0}
      hourCount={24}
      onEventResize={onEventResize}
    />,
  )
  fireEvent.pointerDown(handle(edge), { clientY: slotY(pressSlot), clientX: 100 })
  if (moveSlot !== undefined) {
    fireEvent.pointerMove(handle(edge), { clientY: slotY(moveSlot), clientX: 100 })
  }
  const last = ghostProps[ghostProps.length - 1]
  fireEvent.pointerUp(handle(edge))
  return {
    ghost: [last.startSlot, last.endSlot],
    committed: onEventResize.mock.calls[0]?.[0] as CalendarEvent | undefined,
  }
}

const TEN_SIXTEEN = 40 + 10 / 15
const NINE_FIFTY_FIVE = 39 + 2 / 3 // 09:55 = slot 39.667

describe('WeekCalendarView resize ghost matches the commit (#387)', () => {
  beforeEach(() => {
    ghostProps.length = 0
  })

  it('sub-slot start dragged to its minimum draws 10:10-10:25', () => {
    const { ghost, committed } = resize(
      ev('2026-05-04T10:10:00', '2026-05-04T10:50:00'),
      'end',
      42,
      0,
    )
    expect(ghost[0]).toBeCloseTo(TEN_SIXTEEN)
    expect(ghost[1]).toBeCloseTo(TEN_SIXTEEN + 1)
    expect(committed?.end).toBe(new Date('2026-05-04T10:25:00').toISOString())
  })

  it('an unmoved end press on 09:00-10:10 draws the original event', () => {
    const { ghost, committed } = resize(ev('2026-05-04T09:00:00', '2026-05-04T10:10:00'), 'end', 40)
    expect(ghost[0]).toBeCloseTo(36)
    expect(ghost[1]).toBeCloseTo(TEN_SIXTEEN)
    expect(committed).toBeUndefined()
  })

  it('an unmoved start press on 10:00-10:10 draws the original event', () => {
    const { ghost, committed } = resize(
      ev('2026-05-04T10:00:00', '2026-05-04T10:10:00'),
      'start',
      40,
    )
    expect(ghost[0]).toBeCloseTo(40)
    expect(ghost[1]).toBeCloseTo(TEN_SIXTEEN)
    expect(committed).toBeUndefined()
  })

  it('an unmoved end press at the lower part of a straddling end strip draws the event', () => {
    const { ghost } = resize(ev('2026-05-04T10:00:00', '2026-05-04T10:20:00'), 'end', 41)
    expect(ghost[1]).toBeCloseTo(41 + 1 / 3)
  })

  it('a 10:00-10:10 start dragged away and back draws the clamped 09:55', () => {
    const { ghost, committed } = resize(
      ev('2026-05-04T10:00:00', '2026-05-04T10:10:00'),
      'start',
      40,
      44,
    )
    expect(ghost[0]).toBeCloseTo(NINE_FIFTY_FIVE)
    expect(ghost[1]).toBeCloseTo(TEN_SIXTEEN)
    expect(committed?.start).toBe(new Date('2026-05-04T09:55:00').toISOString())
  })

  it('a start dragged past a 09:00-10:10 end draws the committed 09:55', () => {
    const { ghost, committed } = resize(
      ev('2026-05-04T09:00:00', '2026-05-04T10:10:00'),
      'start',
      36,
      60,
    )
    expect(ghost[0]).toBeCloseTo(NINE_FIFTY_FIVE)
    expect(committed?.start).toBe(new Date('2026-05-04T09:55:00').toISOString())
  })

  it('an end dragged to a slot draws that slot boundary', () => {
    const { ghost, committed } = resize(
      ev('2026-05-04T10:00:00', '2026-05-04T11:00:00'),
      'end',
      43,
      47,
    )
    expect(ghost).toEqual([40, 48])
    expect(committed?.end).toBe(new Date('2026-05-04T12:00:00').toISOString())
  })

  it('an unmoved end press on a later-day end draws to the column bottom', () => {
    const { ghost } = resize(ev('2026-05-04T22:00:00', '2026-05-05T02:00:00'), 'end', 95)
    expect(ghost).toEqual([88, 96])
  })
})

// The commit sets local wall-clock times, so on a DST day the ghost must read slots off the wall
// clock too, not elapsed time since midnight (an hour off after the 02:00 change).
describe('WeekCalendarView resize ghost on DST days (#387)', () => {
  const ORIGINAL_TZ = process.env['TZ']

  beforeEach(() => {
    process.env['TZ'] = 'America/New_York'
  })

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env['TZ']
    } else {
      process.env['TZ'] = ORIGINAL_TZ
    }
  })

  it('an unmoved end press on the spring-forward day draws the event', () => {
    const { ghost, committed } = resize(
      ev('2026-03-08T10:00:00', '2026-03-08T11:00:00'),
      'end',
      43,
      undefined,
      '2026-03-08',
    )
    expect(ghost).toEqual([40, 44])
    expect(committed).toBeUndefined()
  })

  it('a start dragged up on the spring-forward day draws the committed start', () => {
    const { ghost, committed } = resize(
      ev('2026-03-08T10:00:00', '2026-03-08T11:00:00'),
      'start',
      40,
      38,
      '2026-03-08',
    )
    expect(ghost).toEqual([38, 44])
    expect(committed?.start).toBe(new Date('2026-03-08T09:30:00').toISOString())
  })

  it('an end dragged down on the fall-back day draws the committed end', () => {
    const { ghost, committed } = resize(
      ev('2026-11-01T10:00:00', '2026-11-01T11:00:00'),
      'end',
      43,
      47,
      '2026-11-01',
    )
    expect(ghost).toEqual([40, 48])
    expect(committed?.end).toBe(new Date('2026-11-01T12:00:00').toISOString())
  })
})
