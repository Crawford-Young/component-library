import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from '@/components/ui/week-calendar-view'

// #375 / #392: a resize that never left its press slot commits nothing, whatever the edge
// and the event length; one that moved commits the slot it was released on, so a later-day end
// dragged back to the column bottom ends at that day's midnight. Full-day window and the default
// 56px hour, so with happy-dom's zero rects a pointer at clientY = slot * 14 + 1 is on that slot.
const SLOT_PX = 14

function slotY(slot: number): number {
  return slot * SLOT_PX + 1
}

function renderWeek(event: CalendarEvent, onEventResize = vi.fn()) {
  render(
    <WeekCalendarView
      defaultWeekStart="2026-05-04"
      events={[event]}
      hourStart={0}
      hourCount={24}
      onEventResize={onEventResize}
    />,
  )
  return onEventResize
}

function handle(edge: 'start' | 'end'): Element {
  return document.querySelector(`[data-resize="${edge}"]`) as Element
}

function ev(start: string, end: string): CalendarEvent {
  return { id: 'r', title: 'Review', start, end }
}

const EVENTS: readonly [string, CalendarEvent][] = [
  ['an hour', ev('2026-05-04T10:00:00', '2026-05-04T11:00:00')],
  ['10 minutes', ev('2026-05-04T10:00:00', '2026-05-04T10:10:00')],
  ['a sub-slot start', ev('2026-05-04T10:10:00', '2026-05-04T10:25:00')],
  ['a sub-slot end', ev('2026-05-04T09:00:00', '2026-05-04T10:10:00')],
  ['00:00 to 00:10', ev('2026-05-04T00:00:00', '2026-05-04T00:10:00')],
  ['a midnight end', ev('2026-05-04T22:00:00', '2026-05-05T00:00:00')],
  ['an overnight span', ev('2026-05-04T22:00:00', '2026-05-05T02:00:00')],
  ['a multi-day span', ev('2026-05-04T10:00:00', '2026-05-06T11:00:00')],
]

describe('WeekCalendarView resize press-release (#375)', () => {
  describe.each(['start', 'end'] as const)('on the %s handle', (edge) => {
    it.each(EVENTS)('commits nothing for %s', (_name, event) => {
      const onEventResize = renderWeek(event)
      fireEvent.pointerDown(handle(edge), { clientY: 100, clientX: 100 })
      fireEvent.pointerUp(handle(edge))
      expect(onEventResize).not.toHaveBeenCalled()
    })
  })

  it('a pointer that stays in the press slot is still a press', () => {
    const event = ev('2026-05-04T10:00:00', '2026-05-04T10:10:00')
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle('start'), { clientY: slotY(40), clientX: 100 })
    fireEvent.pointerMove(handle('start'), { clientY: slotY(40) + 2, clientX: 100 })
    fireEvent.pointerUp(handle('start'))
    expect(onEventResize).not.toHaveBeenCalled()
  })

  // The end handle sits at the chip's bottom edge, in the slot holding the event's last instant
  // (the column bottom for a later-day end): jitter inside that slot is still a press.
  it.each([
    ['09:00-10:10', ev('2026-05-04T09:00:00', '2026-05-04T10:10:00'), 40],
    ['10:00-10:25', ev('2026-05-04T10:00:00', '2026-05-04T10:25:00'), 41],
    ['10:00-10:10', ev('2026-05-04T10:00:00', '2026-05-04T10:10:00'), 40],
    ['10:00-11:00', ev('2026-05-04T10:00:00', '2026-05-04T11:00:00'), 43],
    ['an overnight span', ev('2026-05-04T22:00:00', '2026-05-05T02:00:00'), 95],
    ['a multi-day span', ev('2026-05-04T10:00:00', '2026-05-06T11:00:00'), 95],
  ])('end-handle jitter inside its slot commits nothing for %s', (_name, event, slot) => {
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle('end'), { clientY: slotY(slot), clientX: 100 })
    fireEvent.pointerMove(handle('end'), { clientY: slotY(slot) + 1, clientX: 100 })
    fireEvent.pointerUp(handle('end'))
    expect(onEventResize).not.toHaveBeenCalled()
  })

  // A 6px handle strip on an edge off a slot boundary straddles two slots: a press in either,
  // then jitter inside it, is a press. 09:00-10:02's end strip spans y 556-562 (slots 39 and 40);
  // 10:10-11:00's start strip spans y 569-575 (slots 40 and 41).
  it.each([
    ['end', ev('2026-05-04T09:00:00', '2026-05-04T10:02:00'), 557],
    ['end', ev('2026-05-04T09:00:00', '2026-05-04T10:02:00'), 561],
    ['start', ev('2026-05-04T10:10:00', '2026-05-04T11:00:00'), 570],
    ['start', ev('2026-05-04T10:10:00', '2026-05-04T11:00:00'), 575],
  ] as const)('a %s-handle press straddling two slots is a press (case %#)', (edge, event, y) => {
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle(edge), { clientY: y, clientX: 100 })
    fireEvent.pointerMove(handle(edge), { clientY: y + 1, clientX: 100 })
    fireEvent.pointerUp(handle(edge))
    expect(onEventResize).not.toHaveBeenCalled()
  })

  // An event shorter than a slot is drawn a slot tall, so its strips can run into the slot below
  // its end: 14:10-14:12's start strip spans y 793-799 (slots 56 and 57), its end strip y 801-807
  // (slot 57); 10:09-10:14's start strip spans y 568-574 (slots 40 and 41). A press in the lower
  // slot, then jitter inside it, is still a press: jitter is measured from the press slot.
  it.each([
    ['start', ev('2026-05-04T14:10:00', '2026-05-04T14:12:00'), 798.5],
    ['start', ev('2026-05-04T10:09:00', '2026-05-04T10:14:00'), 574.2],
    ['end', ev('2026-05-04T14:10:00', '2026-05-04T14:12:00'), 805],
  ] as const)(
    'a %s-handle press on a sub-slot event below its end slot is a press (case %#)',
    (edge, event, y) => {
      const onEventResize = renderWeek(event)
      fireEvent.pointerDown(handle(edge), { clientY: y, clientX: 100 })
      fireEvent.pointerMove(handle(edge), { clientY: y + 1, clientX: 100 })
      fireEvent.pointerUp(handle(edge))
      expect(onEventResize).not.toHaveBeenCalled()
    },
  )
})

describe('WeekCalendarView resize-end of a later-day end back to the column bottom (#375)', () => {
  it.each([
    ['overnight', ev('2026-05-04T22:00:00', '2026-05-05T02:00:00')],
    ['multi-day', ev('2026-05-04T10:00:00', '2026-05-06T11:00:00')],
  ])('a moved %s end released on the bottom slot ends at midnight', (_name, event) => {
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle('end'), { clientY: 100, clientX: 100 })
    fireEvent.pointerMove(handle('end'), { clientY: slotY(92), clientX: 100 })
    fireEvent.pointerMove(handle('end'), { clientY: slotY(95), clientX: 100 })
    fireEvent.pointerUp(handle('end'))
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).end).toBe(
      new Date('2026-05-05T00:00:00').toISOString(),
    )
  })

  it('a moved start released back on its seeded slot commits that slot', () => {
    const event = ev('2026-05-04T10:10:00', '2026-05-04T11:00:00')
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle('start'), { clientY: slotY(40), clientX: 100 })
    fireEvent.pointerMove(handle('start'), { clientY: slotY(38), clientX: 100 })
    fireEvent.pointerMove(handle('start'), { clientY: slotY(40), clientX: 100 })
    fireEvent.pointerUp(handle('start'))
    expect((onEventResize.mock.calls[0][0] as CalendarEvent).start).toBe(
      new Date('2026-05-04T10:00:00').toISOString(),
    )
  })
})

// #388: a moved resize-start holds the start at least one slot duration (15 min) before the real
// end, mirroring the end edge's `earliest`, so an end inside a slot is not rounded down to a whole
// slot (10:00-10:10 used to commit 09:45). It never goes above the column day's 00:00.
describe('WeekCalendarView moved resize-start keeps a minimum length (#388)', () => {
  function dragStart(event: CalendarEvent, slots: readonly number[]): CalendarEvent {
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle('start'), { clientY: slotY(slots[0]), clientX: 100 })
    for (const slot of slots.slice(1)) {
      fireEvent.pointerMove(handle('start'), { clientY: slotY(slot), clientX: 100 })
    }
    fireEvent.pointerUp(handle('start'))
    expect(onEventResize).toHaveBeenCalledTimes(1)
    return onEventResize.mock.calls[0][0] as CalendarEvent
  }

  it.each([
    [
      '10:00-10:10 moved and returned',
      ev('2026-05-04T10:00:00', '2026-05-04T10:10:00'),
      [40, 38, 40],
      '2026-05-04T09:55:00',
    ],
    [
      '10:00-10:10 dragged past its end',
      ev('2026-05-04T10:00:00', '2026-05-04T10:10:00'),
      [40, 45],
      '2026-05-04T09:55:00',
    ],
    [
      '09:00-10:10 dragged past its end',
      ev('2026-05-04T09:00:00', '2026-05-04T10:10:00'),
      [36, 42],
      '2026-05-04T09:55:00',
    ],
    [
      '10:00-11:00 dragged past its end',
      ev('2026-05-04T10:00:00', '2026-05-04T11:00:00'),
      [40, 50],
      '2026-05-04T10:45:00',
    ],
    [
      '10:00-10:10 dragged up',
      ev('2026-05-04T10:00:00', '2026-05-04T10:10:00'),
      [40, 36],
      '2026-05-04T09:00:00',
    ],
    [
      'an overnight span dragged to the column bottom',
      ev('2026-05-04T22:00:00', '2026-05-05T02:00:00'),
      [88, 95],
      '2026-05-04T23:45:00',
    ],
  ] as const)('%s commits its start at the clamp', (_name, event, slots, start) => {
    const resized = dragStart(event, slots)
    expect([resized.start, resized.end]).toEqual([new Date(start).toISOString(), event.end])
  })

  // A drag whose clamped start equals the original is no change (#392).
  it.each([
    [
      '10:10-10:25 dragged past its end',
      ev('2026-05-04T10:10:00', '2026-05-04T10:25:00'),
      [40, 41, 44],
    ],
    ['00:00-00:10 moved and returned', ev('2026-05-04T00:00:00', '2026-05-04T00:10:00'), [0, 2, 0]],
  ] as const)('%s commits nothing (clamped to the original start)', (_name, event, slots) => {
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle('start'), { clientY: slotY(slots[0]), clientX: 100 })
    for (const slot of slots.slice(1)) {
      fireEvent.pointerMove(handle('start'), { clientY: slotY(slot), clientX: 100 })
    }
    fireEvent.pointerUp(handle('start'))
    expect(onEventResize).not.toHaveBeenCalled()
  })
})

// #392: a resize that ends unchanged is not a change: no onEventResize and no locked-change prompt.
describe('WeekCalendarView unmoved resize commits nothing (#392)', () => {
  const EVENT = ev('2026-05-04T10:00:00', '2026-05-04T11:00:00')

  function renderLocked(event: CalendarEvent, confirmLockedChange = vi.fn()) {
    const onEventResize = vi.fn()
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-04"
        events={[{ ...event, locked: true }]}
        hourStart={0}
        hourCount={24}
        onEventResize={onEventResize}
        confirmLockedChange={confirmLockedChange}
      />,
    )
    return { onEventResize, confirmLockedChange }
  }

  it.each(['start', 'end'] as const)(
    'a press-release on the %s handle skips onEventResize',
    (edge) => {
      const onEventResize = renderWeek(EVENT)
      fireEvent.pointerDown(handle(edge), { clientY: 100, clientX: 100 })
      fireEvent.pointerUp(handle(edge))
      expect(onEventResize).not.toHaveBeenCalled()
    },
  )

  it.each(['start', 'end'] as const)(
    'a press-release on a locked event %s handle never prompts',
    (edge) => {
      const { onEventResize, confirmLockedChange } = renderLocked(EVENT)
      fireEvent.pointerDown(handle(edge), { clientY: 100, clientX: 100 })
      fireEvent.pointerUp(handle(edge))
      expect(confirmLockedChange).not.toHaveBeenCalled()
      expect(onEventResize).not.toHaveBeenCalled()
    },
  )

  it('a genuine resize of a locked event still prompts and commits once approved', () => {
    const confirmLockedChange = vi.fn(() => true)
    const { onEventResize } = renderLocked(EVENT, confirmLockedChange)
    fireEvent.pointerDown(handle('end'), { clientY: slotY(43), clientX: 100 })
    fireEvent.pointerMove(handle('end'), { clientY: slotY(46), clientX: 100 })
    fireEvent.pointerUp(handle('end'))
    expect(confirmLockedChange).toHaveBeenCalledTimes(1)
    expect(onEventResize).toHaveBeenCalledTimes(1)
  })

  // A drag that leaves and returns to the edge commits the same instant, whatever string format
  // the event was stored in (`toISOString()` Z instants, seconds-less local text).
  const SAME_INSTANT: readonly [string, CalendarEvent][] = [
    [
      'a Z instant',
      ev(new Date(2026, 4, 4, 10).toISOString(), new Date(2026, 4, 4, 11).toISOString()),
    ],
    ['seconds-less local text', ev('2026-05-04T10:00', '2026-05-04T11:00')],
  ]

  it.each(SAME_INSTANT)('a drag back to the end edge of %s commits nothing', (_, event) => {
    const confirmLockedChange = vi.fn(() => true)
    const { onEventResize } = renderLocked(event, confirmLockedChange)
    fireEvent.pointerDown(handle('end'), { clientY: slotY(43), clientX: 100 })
    fireEvent.pointerMove(handle('end'), { clientY: slotY(46), clientX: 100 })
    fireEvent.pointerMove(handle('end'), { clientY: slotY(43), clientX: 100 })
    fireEvent.pointerUp(handle('end'))
    expect(confirmLockedChange).not.toHaveBeenCalled()
    expect(onEventResize).not.toHaveBeenCalled()
  })

  it.each(SAME_INSTANT)('a drag back to the start edge of %s commits nothing', (_, event) => {
    const onEventResize = renderWeek(event)
    fireEvent.pointerDown(handle('start'), { clientY: slotY(40), clientX: 100 })
    fireEvent.pointerMove(handle('start'), { clientY: slotY(36), clientX: 100 })
    fireEvent.pointerMove(handle('start'), { clientY: slotY(40), clientX: 100 })
    fireEvent.pointerUp(handle('start'))
    expect(onEventResize).not.toHaveBeenCalled()
  })

  it('a genuine unlocked resize still fires onEventResize once', () => {
    const onEventResize = renderWeek(EVENT)
    fireEvent.pointerDown(handle('end'), { clientY: slotY(43), clientX: 100 })
    fireEvent.pointerMove(handle('end'), { clientY: slotY(46), clientX: 100 })
    fireEvent.pointerUp(handle('end'))
    expect(onEventResize).toHaveBeenCalledTimes(1)
  })
})
