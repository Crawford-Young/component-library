import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { WeekCalendarView, type WeekCalendarViewProps } from './week-calendar-view'

/*
 * #430: from four middle-day continuations (#381) in one day column on, the column draws one
 * "N events continue" strip in the strip lane instead of a strip each, opening a list of them as
 * chips with their own popovers. The week of Sun 3 May 2026: Tuesday 5 May (column 2) is a middle
 * day of all five events below; Wednesday 6 of the first two only.
 */

const TUE = 2
const WED = 3
const FIVE: readonly CalendarEvent[] = [
  { id: 'c1', title: 'Conference', start: '2026-05-04T20:00:00', end: '2026-05-07T08:00:00' },
  { id: 'c2', title: 'Retreat', start: '2026-05-04T18:00:00', end: '2026-05-08T09:00:00' },
  { id: 'c3', title: 'Road trip', start: '2026-05-03T22:00:00', end: '2026-05-06T07:00:00' },
  { id: 'c4', title: 'Festival', start: '2026-05-04T21:00:00', end: '2026-05-06T10:00:00' },
  { id: 'c5', title: 'Hackathon', start: '2026-05-04T09:00:00', end: '2026-05-06T18:00:00' },
]
const TITLES = FIVE.map((e) => e.title)
const SUMMARY = '5 events continue on Tuesday 5'
const LIST = 'Tuesday 5, continuing all day'
/** The view's summary floor: a 24px target inside the chip's 1px inset on each side. */
const SUMMARY_FLOOR_PX = 26

let columnPx = 0

afterEach(() => {
  vi.restoreAllMocks()
  columnPx = 0
})

function renderWeek(
  events: readonly CalendarEvent[],
  extra: Partial<WeekCalendarViewProps> = {},
): ReturnType<typeof render> {
  // happy-dom has no layout: every element reports this width, and only the view reads it.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => columnPx)
  return render(<WeekCalendarView defaultWeekStart="2026-05-03" events={[...events]} {...extra} />)
}

function column(i: number): HTMLElement {
  const columns = [
    ...new Set([...document.querySelectorAll('[data-drag-cell]')].map((c) => c.parentElement!)),
  ]
  return columns[i] as HTMLElement
}

/** Text a sighted user reads: the element's text without its sr-only parts. */
function visibleText(el: HTMLElement): string {
  const copy = el.cloneNode(true) as HTMLElement
  for (const hidden of copy.querySelectorAll('.sr-only')) hidden.remove()
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/** The summary strip's width, as a percentage of its column. */
function summaryWidth(): number {
  const root = screen.getByRole('button', { name: SUMMARY }).parentElement!
  return Number.parseFloat(/calc\(([\d.]+)%/.exec(root.style.width)![1]!)
}

async function openList(): Promise<HTMLElement> {
  await userEvent.click(screen.getByRole('button', { name: SUMMARY }))
  return screen.getByRole('dialog', { name: LIST })
}

describe('WeekCalendarView continuation summary (#430)', () => {
  it('draws five strips on a day as one "5 events continue" strip, not a strip each', () => {
    renderWeek(FIVE)
    const tue = within(column(TUE))
    expect(tue.queryAllByRole('button', { name: /continues all day/ })).toHaveLength(0)
    const summary = tue.getByRole('button', { name: SUMMARY })
    expect(visibleText(summary)).toBe('5 events continue')
    // Wednesday has two middle days: still a strip each.
    expect(within(column(WED)).getAllByRole('button', { name: /continues all day/ })).toHaveLength(
      2,
    )
  })

  it('keeps three strips as strips', () => {
    renderWeek(FIVE.slice(0, 3))
    expect(screen.queryByRole('button', { name: /events continue/ })).toBeNull()
    expect(within(column(TUE)).getAllByRole('button', { name: /continues all day/ })).toHaveLength(
      3,
    )
  })

  it('summarizes from four strips on', () => {
    renderWeek(FIVE.slice(0, 4))
    expect(
      within(column(TUE)).getByRole('button', { name: '4 events continue on Tuesday 5' }),
    ).toBeInTheDocument()
  })

  it('draws the summary at the quarter where that holds its target, else wider, to half', () => {
    columnPx = 400
    renderWeek(FIVE)
    expect(summaryWidth()).toBeCloseTo(25, 6)
  })

  it('grows the summary to its 24px target in a column too narrow for it in the quarter', () => {
    columnPx = 90
    renderWeek(FIVE)
    expect(summaryWidth()).toBeCloseTo((SUMMARY_FLOOR_PX / columnPx) * 100, 6)
  })

  it('holds the summary to half a phone column', () => {
    columnPx = 44
    renderWeek(FIVE)
    expect(summaryWidth()).toBeCloseTo(50, 6)
  })

  it('cuts the summary square at a window edge, as a strip', () => {
    // The start and end pieces would grow a plain window to the whole day: a fixed one holds.
    renderWeek(FIVE, { hourStart: 8, hourCount: 10, fixedWindow: true })
    const root = screen.getByRole('button', { name: SUMMARY }).parentElement!
    expect(root).toHaveClass('rounded-t-none', 'rounded-b-none')
  })

  it('keeps its rounded ends where the window is the whole day', () => {
    renderWeek(FIVE, { hourStart: 0, hourCount: 24 })
    const root = screen.getByRole('button', { name: SUMMARY }).parentElement!
    expect(root).not.toHaveClass('rounded-t-none')
    expect(root).not.toHaveClass('rounded-b-none')
  })

  it('opens a named list of the events as chips, focus on the first', async () => {
    renderWeek(FIVE)
    const list = await openList()
    const buttons = within(list)
      .getAllByRole('listitem')
      .map((li) => within(li).getByRole('button'))
    expect(buttons.map((b) => b.textContent)).toEqual(TITLES.map((t) => `${t}, continues all day`))
    await waitFor(() => expect(buttons[0]).toHaveFocus())
  })

  it('opens by keyboard too', async () => {
    renderWeek(FIVE)
    screen.getByRole('button', { name: SUMMARY }).focus()
    await userEvent.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: LIST })).toBeInTheDocument()
  })

  it("a listed event opens its usual popover and fires onEventClick on the day's piece", async () => {
    const onEventClick = vi.fn()
    renderWeek(FIVE, { onEventClick })
    const list = await openList()
    await userEvent.click(within(list).getByRole('button', { name: /^Festival/ }))
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: expect.stringMatching(/^c4:overflow:/), title: 'Festival' }),
    )
    const popover = screen.getByRole('dialog', { name: 'Festival' })
    expect(popover).toHaveTextContent('continues all day')
    // Read-only, as the strip it replaces (#381): no edit or delete on a continuation.
    expect(within(popover).queryByRole('button', { name: 'Edit' })).toBeNull()
  })

  it('Escape closes the event popover, then the list, focus back on each opener', async () => {
    renderWeek(FIVE, { onEventEdit: vi.fn() })
    const summary = screen.getByRole('button', { name: SUMMARY })
    const list = await openList()
    const festival = within(list).getByRole('button', { name: /^Festival/ })
    await userEvent.click(festival)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Festival' })).toBeNull()
    expect(screen.getByRole('dialog', { name: LIST })).toBeInTheDocument()
    await waitFor(() => expect(festival).toHaveFocus())
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: LIST })).toBeNull()
    await waitFor(() => expect(summary).toHaveFocus())
  })

  it('selects the base event from a listed piece on Ctrl+click', async () => {
    const onSelectedEventIdsChange = vi.fn()
    renderWeek(FIVE, { onSelectedEventIdsChange })
    const list = await openList()
    fireEvent.click(within(list).getByRole('button', { name: /^Retreat/ }), { ctrlKey: true })
    expect(onSelectedEventIdsChange).toHaveBeenCalledWith(['c2'])
  })

  it('a listed event that goes away while focused leaves focus on the list', async () => {
    const { rerender } = renderWeek(FIVE)
    const list = await openList()
    within(list)
      .getByRole('button', { name: /^Hackathon/ })
      .focus()
    rerender(
      <WeekCalendarView defaultWeekStart="2026-05-03" events={FIVE.slice(0, 4)} resyncToken={1} />,
    )
    expect(within(list).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByRole('button', { name: '4 events continue on Tuesday 5' })).toBeVisible()
    await waitFor(() => expect(list).toHaveFocus())
  })

  it('falling to three strips with the list open moves focus to the day header', async () => {
    const { rerender } = renderWeek(FIVE)
    const list = await openList()
    within(list)
      .getByRole('button', { name: /^Hackathon/ })
      .focus()
    rerender(
      <WeekCalendarView defaultWeekStart="2026-05-03" events={FIVE.slice(0, 3)} resyncToken={1} />,
    )
    expect(screen.queryByRole('button', { name: /events continue/ })).toBeNull()
    expect(within(column(TUE)).getAllByRole('button', { name: /continues all day/ })).toHaveLength(
      3,
    )
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tue 5' })).toHaveFocus())
  })
})
