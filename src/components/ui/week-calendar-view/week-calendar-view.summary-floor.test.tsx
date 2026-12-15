import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { CONTINUATION_SHARE, SUMMARY_FLOOR_PX } from './day-column-layout'
import { WeekCalendarView } from './week-calendar-view'

/*
 * #476: the continuation summary's floor is a share of the column's width, and percentages resolve
 * against the column's fractional width. The integer `clientWidth` rounds up as well as down: a
 * 52.563px column read as 53 drew the 26px floor 25.78px wide, its target 23.78px (measured in a
 * 457px week). The view takes the width from its ResizeObserver's `contentRect` instead, which is
 * fractional, excludes the border and ignores transforms (and, unlike `contentBoxSize`, Safari
 * 13.1-15.3 have it); `clientWidth` stands in until the observer reports a column.
 */

/** Five events whose middle days meet on Tuesday 5 May 2026: one "5 events continue" summary. */
const FIVE: readonly CalendarEvent[] = [
  { id: 'c1', title: 'Conference', start: '2026-05-04T20:00:00', end: '2026-05-07T08:00:00' },
  { id: 'c2', title: 'Retreat', start: '2026-05-04T18:00:00', end: '2026-05-08T09:00:00' },
  { id: 'c3', title: 'Road trip', start: '2026-05-03T22:00:00', end: '2026-05-06T07:00:00' },
  { id: 'c4', title: 'Festival', start: '2026-05-04T21:00:00', end: '2026-05-06T10:00:00' },
  { id: 'c5', title: 'Hackathon', start: '2026-05-04T09:00:00', end: '2026-05-06T18:00:00' },
]
const SUMMARY = '5 events continue on Tuesday 5'
/** The 457px week's measured columns: 52.563px of content, read by `clientWidth` as 53. */
const CLIENT_PX = 53
const CONTENT_PX = 52.5625

let resizeCallback: ResizeObserverCallback | undefined
const observed: Element[] = []

beforeEach(() => {
  resizeCallback = undefined
  observed.length = 0
  // happy-dom has no layout: every element reports this width, and only the view reads it.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => CLIENT_PX)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb
      }
      observe(el: Element): void {
        observed.push(el)
      }
      disconnect(): void {}
    },
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** The summary strip's width, as a percentage of its column. */
function summaryWidth(): number {
  const root = screen.getByRole('button', { name: SUMMARY }).parentElement!
  return Number.parseFloat(/calc\(([\d.]+)%/.exec(root.style.width)![1]!)
}

/**
 * The observer reporting every observed column at `width` px of content, as `contentRect` only:
 * Safari 13.1-15.3 have no `contentBoxSize`.
 */
function report(width: number): void {
  const entries = observed.map(
    (target) =>
      ({
        target,
        contentRect: { width, height: 0 },
      }) as unknown as ResizeObserverEntry,
  )
  act(() => resizeCallback!(entries, {} as ResizeObserver))
}

describe('WeekCalendarView continuation summary floor (#476)', () => {
  it("holds the summary's floor against the observed fractional width, not clientWidth", () => {
    render(<WeekCalendarView defaultWeekStart="2026-05-03" events={[...FIVE]} />)
    expect(summaryWidth()).toBeCloseTo((SUMMARY_FLOOR_PX / CLIENT_PX) * 100, 6)
    report(CONTENT_PX)
    expect(summaryWidth()).toBeCloseTo((SUMMARY_FLOOR_PX / CONTENT_PX) * 100, 6)
  })

  it('keeps the observed width when a resize reports no change to a column', () => {
    render(<WeekCalendarView defaultWeekStart="2026-05-03" events={[...FIVE]} />)
    report(CONTENT_PX)
    act(() => resizeCallback!([], {} as ResizeObserver))
    expect(summaryWidth()).toBeCloseTo((SUMMARY_FLOOR_PX / CONTENT_PX) * 100, 6)
  })

  it('leaves a column the observer reports at no width unmeasured, at the quarter', () => {
    render(<WeekCalendarView defaultWeekStart="2026-05-03" events={[...FIVE]} />)
    report(0)
    expect(summaryWidth()).toBeCloseTo(CONTINUATION_SHARE * 100, 6)
  })
})
