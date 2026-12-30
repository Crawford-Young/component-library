import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { compileTailwind } from '../../../../tests/unit/compile-tailwind'
import { SUMMARY_FLOOR_PX } from './day-column-layout'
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
/** FIVE by each event's own start (every middle day itself starts at midnight). */
const BY_START = ['Road trip', 'Hackathon', 'Retreat', 'Conference', 'Festival'] as const
const SUMMARY = '5 events continue on Tuesday 5'
const LIST = 'Tuesday 5, continuing all day'
/** A one-hour event on Tuesday: no strip lists it. */
const LUNCH: CalendarEvent = {
  id: 'lunch',
  title: 'Lunch',
  start: '2026-05-05T12:00:00',
  end: '2026-05-05T13:00:00',
}
const PHONE_WIDTH = 390
const PHONE_HEIGHT = 844
/** A strip short enough that the list fits below it. */
const STRIP_TOP = 100
const STRIP_HEIGHT = 40
const DESKTOP_WIDTH = 1280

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

  it('pads its vertical label on the physical top and bottom (#312)', async () => {
    renderWeek(FIVE)
    const summary = screen.getByRole('button', { name: SUMMARY })
    expect(summary.className.split(' ')).toContain('[writing-mode:vertical-rl]')
    // Some WebKit builds keep every button horizontal, so the text carries it too.
    expect(summary.querySelector('span')).toHaveClass('[writing-mode:vertical-rl]')
    // Tailwind 4's px-* / py-* are padding-inline / -block, which turn sideways in vertical-rl.
    const root = await compileTailwind(
      `@import 'tailwindcss/theme.css';
       @import 'tailwindcss/utilities.css' source(none);
       @config './fixtures/consumer.tailwind.config.ts';
       @source inline(${JSON.stringify(summary.className)});`,
    )
    const props: string[] = []
    root.walkDecls(/^(padding|margin)/, (decl) => {
      props.push(decl.prop)
    })
    expect(props).toEqual(expect.arrayContaining(['padding-top', 'padding-bottom']))
    expect(props.filter((prop) => /-(block|inline)/.test(prop))).toEqual([])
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

  it('summarizes two and three strips in a phone column (#441)', () => {
    columnPx = 44
    renderWeek(FIVE.slice(0, 3))
    const tue = within(column(TUE))
    expect(tue.queryAllByRole('button', { name: /continues all day/ })).toHaveLength(0)
    expect(tue.getByRole('button', { name: '3 events continue on Tuesday 5' })).toBeInTheDocument()
    // Wednesday 6 has two middle days (Conference, Retreat).
    const wed = within(column(WED))
    expect(wed.queryAllByRole('button', { name: /continues all day/ })).toHaveLength(0)
    expect(
      wed.getByRole('button', { name: '2 events continue on Wednesday 6' }),
    ).toBeInTheDocument()
  })

  it('summarizes two and three strips in a 500px week column, where their floors pass the half (#465)', () => {
    columnPx = 60
    renderWeek(FIVE.slice(0, 3))
    const tue = within(column(TUE))
    expect(tue.queryAllByRole('button', { name: /continues all day/ })).toHaveLength(0)
    expect(tue.getByRole('button', { name: '3 events continue on Tuesday 5' })).toBeInTheDocument()
    expect(
      within(column(WED)).getByRole('button', { name: '2 events continue on Wednesday 6' }),
    ).toBeInTheDocument()
  })

  it('keeps a lone strip a strip in a phone column (#441)', () => {
    columnPx = 44
    renderWeek(FIVE.slice(0, 1))
    expect(screen.queryByRole('button', { name: /events continue/ })).toBeNull()
    expect(within(column(TUE)).getAllByRole('button', { name: /continues all day/ })).toHaveLength(
      1,
    )
  })

  it('keeps three strips as strips where their 26px floors fit in half the column (#465)', () => {
    columnPx = 160
    renderWeek(FIVE.slice(0, 3))
    expect(screen.queryByRole('button', { name: /events continue/ })).toBeNull()
    expect(within(column(TUE)).getAllByRole('button', { name: /continues all day/ })).toHaveLength(
      3,
    )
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

  it('opens a named list of the events as chips by start, focus on the first', async () => {
    renderWeek(FIVE)
    const list = await openList()
    const buttons = within(list)
      .getAllByRole('listitem')
      .map((li) => within(li).getByRole('button'))
    expect(buttons.map((b) => b.textContent)).toEqual(
      BY_START.map((t) =>
        expect.stringMatching(new RegExp(`^${t}, continues all day, \\w+day, May \\d+$`)),
      ),
    )
    await waitFor(() => expect(buttons[0]).toHaveFocus())
  })

  it('lists events with the same start by title', async () => {
    const start = '2026-05-04T09:00:00'
    const end = '2026-05-07T09:00:00'
    renderWeek([
      { id: 'a', title: 'Zulu', start, end },
      { id: 'b', title: 'Mike', start, end },
      { id: 'c', title: 'Alpha', start, end },
      { id: 'd', title: 'Early', start: '2026-05-04T08:00:00', end },
    ])
    await userEvent.click(screen.getByRole('button', { name: '4 events continue on Tuesday 5' }))
    const list = screen.getByRole('dialog', { name: LIST })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => visibleText(li)),
    ).toEqual(['Early', 'Alpha', 'Mike', 'Zulu'])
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
      expect.objectContaining({ isOverflow: true }),
    )
    const popover = screen.getByRole('dialog', { name: 'Festival' })
    // #427: the whole event's range under the standalone "Continues all day" line.
    expect(within(popover).getByText('Continues all day')).toBeInTheDocument()
    expect(within(popover).getByText('Mon 4, 9:00 PM – Wed 6, 10:00 AM')).toBeInTheDocument()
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

  it('hands focus back to the summary and a listed chip without scrolling the page (#452)', async () => {
    // On screen: happy-dom lays nothing out, and a zero box sits outside its viewport.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(10, 100, 20, 400),
    )
    renderWeek(FIVE, { onEventEdit: vi.fn() })
    const summary = screen.getByRole('button', { name: SUMMARY })
    const list = await openList()
    const festival = within(list).getByRole('button', { name: /^Festival/ })
    await userEvent.click(festival)
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(festival).toHaveFocus())
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    focus.mockClear()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(summary).toHaveFocus())
    expect(focus.mock.contexts).toContain(summary)
    for (const args of focus.mock.calls) expect(args).toEqual([{ preventScroll: true }])
  })

  it('a click outside closes the list and leaves focus where it went (#452)', async () => {
    renderWeek(FIVE)
    const summary = screen.getByRole('button', { name: SUMMARY })
    await openList()
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    await userEvent.click(screen.getByRole('button', { name: 'Tue 5' }))
    expect(screen.queryByRole('dialog', { name: LIST })).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(focus.mock.contexts).not.toContain(summary)
    expect(summary).not.toHaveFocus()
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

  it('opens the list below the strip where neither side has room for it (#206)', async () => {
    mockSummaryRect(178, 198)
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(PHONE_WIDTH)
    // Radix reads the viewport off the root's client box, which happy-dom leaves empty.
    columnPx = PHONE_WIDTH
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(PHONE_HEIGHT)
    renderWeek(FIVE)
    const list = await openList()
    expect(list).toHaveAttribute('data-side', 'bottom')
    expect(list).toHaveClass('max-w-[calc(100vw-1rem)]')
  })

  it('opens the list beside the strip where there is room', async () => {
    mockSummaryRect(400, 430)
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(DESKTOP_WIDTH)
    // Radix reads the viewport off the root's client box: `renderWeek` mocks its width.
    columnPx = DESKTOP_WIDTH
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(PHONE_HEIGHT)
    renderWeek(FIVE)
    expect(await openList()).toHaveAttribute('data-side', 'right')
  })

  it('shows the selection ring, and says how many are selected, when a listed event is', () => {
    renderWeek(FIVE, { selectedEventIds: ['c2', 'c4'] })
    const summary = screen.getByRole('button', { name: `${SUMMARY}, 2 selected` })
    expect(visibleText(summary)).toBe('5 events continue')
    const root = summary.parentElement!
    expect(root).toHaveClass('ring-2', 'ring-ring', 'ring-offset-1', 'ring-offset-background')
    // #431: forced colours drop the ring (a box-shadow); a Highlight outline stands in.
    expect(root).toHaveClass('forced-colors:outline-[color:Highlight]')
  })

  it('draws no selection ring when no listed event is selected', () => {
    // Selected, but an event the strip does not list.
    renderWeek([...FIVE, LUNCH], { selectedEventIds: ['lunch'] })
    expect(screen.getByRole('button', { name: /^Lunch.*selected/ })).toBeInTheDocument()
    const root = screen.getByRole('button', { name: SUMMARY }).parentElement!
    expect(root).not.toHaveClass('ring-2')
    expect(root).not.toHaveClass('forced-colors:outline-[color:Highlight]')
  })

  describe('selected at the end of the scroll frame (#448)', () => {
    // The #436 line inside the strip's bottom: a 2px ring-colour border with a page-colour stripe
    // each side, 2px in (inside the strip's 1px edge), 4px in while focused.
    const BOTTOM_LINE = [
      'isolate',
      'before:absolute',
      'before:-z-10',
      'before:border-ring',
      'before:border-b-2',
      'before:bottom-0.5',
      'has-[>button:focus-visible]:before:bottom-[4px]',
      'forced-colors:before:border-[color:Highlight]',
      'forced-colors:before:bottom-0.5',
      'before:[box-shadow:inset_0_-1px_rgb(var(--background)),0_1px_rgb(var(--background))]',
    ]

    it('draws its ring’s bottom side inside it where the grid is the frame’s last content', () => {
      renderWeek(FIVE, { hourStart: 0, hourCount: 24, selectedEventIds: ['c2'] })
      const root = screen.getByRole('button', { name: `${SUMMARY}, 1 selected` }).parentElement!
      expect(root).toHaveClass(...BOTTOM_LINE)
      // The strip's own edge keeps the outer pixel: the line is not drawn under it.
      expect(root).not.toHaveClass('before:bottom-px')
      // Only the bottom: the strip lane never reaches the column's right edge.
      expect(root).not.toHaveClass('before:border-r-2')
    })

    it('draws none unselected', () => {
      renderWeek(FIVE, { hourStart: 0, hourCount: 24 })
      const root = screen.getByRole('button', { name: SUMMARY }).parentElement!
      expect(root).not.toHaveClass('before:border-b-2')
    })

    it('draws none where an after-row below the grid leaves room for the ring', () => {
      // Monday's start pieces begin after 18:00: the after-row lists them.
      renderWeek(FIVE, { hourStart: 8, hourCount: 10, fixedWindow: true, selectedEventIds: ['c2'] })
      const root = screen.getByRole('button', { name: `${SUMMARY}, 1 selected` }).parentElement!
      expect(root).toHaveClass('ring-2')
      expect(root).not.toHaveClass('before:border-b-2')
    })
  })

  it('draws an edge in a token that stands apart from the grid, hidden while focused', () => {
    renderWeek(FIVE)
    const root = screen.getByRole('button', { name: SUMMARY }).parentElement!
    expect(root).toHaveClass('after:border', 'after:border-muted-foreground')
    // The focus bands' `--ring` edge would sit under it: it gives way in normal colours.
    expect(root).toHaveClass(
      '[@media(forced-colors:none)]:has-[>button:focus-visible]:after:border-transparent',
    )
  })
})

/** The summary button's viewport rect, as a 390px phone or a desktop lays it out. */
function mockSummaryRect(left: number, right: number): void {
  const original = Element.prototype.getBoundingClientRect
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.parentElement?.hasAttribute('data-continuation-summary') !== true) {
      return original.call(this)
    }
    return {
      x: left,
      y: STRIP_TOP,
      left,
      right,
      top: STRIP_TOP,
      bottom: STRIP_TOP + STRIP_HEIGHT,
      width: right - left,
      height: STRIP_HEIGHT,
      toJSON: () => ({}),
    }
  })
}
