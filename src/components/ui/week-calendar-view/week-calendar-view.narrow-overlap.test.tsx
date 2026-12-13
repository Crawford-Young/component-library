import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView } from './week-calendar-view'

/* #362: a narrow day column cascades a same-start pair instead of halving it past its titles. */

/** A 390px phone's 7-day grid is 310px: a 3rem gutter leaves each column about 37px. */
const PHONE_COLUMN_PX = 37
/** A 640px grid: (640 - 48) / 7, about 84.6px a column. */
const WIDE_COLUMN_PX = 84
/** The narrowest chip box, gap included, that still shows a title's first glyph and ellipsis. */
const TITLE_FIT_PX = 28

const events: CalendarEvent[] = [
  { id: 'run', title: 'Run', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
  { id: 'gym', title: 'Gym', start: '2026-05-04T09:00:00', end: '2026-05-04T10:00:00' },
]

let columnPx = 0
let resizeCallback: ResizeObserverCallback | undefined
const observed: Element[] = []
const disconnect = vi.fn()

beforeEach(() => {
  columnPx = 0
  resizeCallback = undefined
  observed.length = 0
  disconnect.mockClear()
  // happy-dom has no layout: every element reports this width, and only the view reads it.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => columnPx)
  // happy-dom reads no Tailwind class, so the chips' 10px text is stated here (#367).
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) =>
    el.classList.contains('pointer-events-auto')
      ? ({ fontSize: '10px' } as CSSStyleDeclaration)
      : real(el, pseudo),
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb
      }
      observe(el: Element): void {
        observed.push(el)
      }
      disconnect = disconnect
    },
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderView(): ReturnType<typeof render> {
  return render(<WeekCalendarView defaultWeekStart="2026-05-03" events={events} />)
}

function chipRoot(name: RegExp): HTMLElement {
  return screen.getByRole('button', { name }).parentElement!
}

/** The overlay's left edge as the view writes it: the minimum's share from the right. */
function overlayLeft(px: number): string {
  return `calc(${(1 - TITLE_FIT_PX / px) * 100}% + 1px)`
}

function expectHalves(): void {
  expect(chipRoot(/^gym/i).style.left).toBe('calc(0% + 1px)')
  expect(chipRoot(/^gym/i).style.width).toBe('calc(50% - 2px)')
  expect(chipRoot(/^run/i).style.left).toBe('calc(50% + 1px)')
  expect(chipRoot(/^run/i).style.width).toBe('calc(50% - 2px)')
}

function expectCascade(px: number): void {
  expect(chipRoot(/^gym/i).style.left).toBe('calc(0% + 1px)')
  expect(chipRoot(/^gym/i).style.width).toBe('calc(100% - 2px)')
  expect(chipRoot(/^run/i).style.left).toBe(overlayLeft(px))
  expect(chipRoot(/^run/i).style.width).toBe(`calc(${(TITLE_FIT_PX / px) * 100}% - 2px)`)
  expect(chipRoot(/^run/i)).toHaveClass('outline', 'outline-1', 'outline-background')
}

describe('WeekCalendarView narrow column overlap (#362)', () => {
  it('splits in halves before any column has a width (SSR, hidden, or no layout)', () => {
    renderView()
    expectHalves()
  })

  it('cascades the pair in a phone-width column', () => {
    columnPx = PHONE_COLUMN_PX
    renderView()
    expectCascade(PHONE_COLUMN_PX)
  })

  it('keeps the halves in a column wide enough for both titles', () => {
    columnPx = WIDE_COLUMN_PX
    renderView()
    expectHalves()
  })

  it('observes every day column and lays out again when one resizes', () => {
    columnPx = WIDE_COLUMN_PX
    renderView()
    expect(observed).toHaveLength(7)
    expectHalves()

    columnPx = PHONE_COLUMN_PX
    act(() => resizeCallback!([], {} as ResizeObserver))
    expectCascade(PHONE_COLUMN_PX)
  })

  it('keeps the same layout when a resize leaves the widths as they were', () => {
    columnPx = PHONE_COLUMN_PX
    renderView()
    const before = chipRoot(/^run/i).style.left
    act(() => resizeCallback!([], {} as ResizeObserver))
    expect(chipRoot(/^run/i).style.left).toBe(before)
  })

  it('disconnects its resize observer on unmount', () => {
    const { unmount } = renderView()
    unmount()
    expect(disconnect).toHaveBeenCalledOnce()
  })

  it('measures once without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined)
    columnPx = PHONE_COLUMN_PX
    renderView()
    expectCascade(PHONE_COLUMN_PX)
  })
})
