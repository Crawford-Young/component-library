import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WeekCalendarView } from '@/components/ui/week-calendar-view'
import { CalendarEventChip } from './calendar-event-chip'
import type { CalendarEvent } from './calendar-event-chip'

/*
 * Short (under 30 minutes) chips. Layout is class-level here (happy-dom has no layout or container
 * queries); `tests/e2e/calendar-chip-short-streak.spec.ts` and
 * `tests/e2e/week-calendar-short-two-line.spec.ts` read it in a browser.
 */

const quarter: CalendarEvent = {
  id: 'q',
  title: 'Stretch',
  start: '2026-05-04T07:00:00',
  end: '2026-05-04T07:15:00',
}
/** A 15-minute chip in a 14-hour grid, as `WeekCalendarView` passes it. */
const gridStyle: React.CSSProperties = {
  position: 'absolute',
  top: '10%',
  height: '1.7857%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}
const trigger = (): HTMLElement => screen.getByRole('button', { name: /^stretch/i })

/** The title line (10px at `leading-tight`) plus the 9px time line at the same leading. */
const TWO_LINES = '[@container(min-height:calc(1.25em_+_11.25px))]'

describe('#345: a short chip with room for two lines shows its time on the second', () => {
  it('the title row is one line tall unless its box has room for the time line under it', () => {
    render(<CalendarEventChip event={quarter} style={gridStyle} />)
    const row = screen.getByText('Stretch').parentElement!
    expect(row).toHaveClass('flex-wrap', 'h-[1lh]', 'overflow-hidden', `${TWO_LINES}:h-auto`)
    expect(screen.getByText('7:00').parentElement).toBe(row)
  })

  it("the row's box is a size container that fills the chip, never under one line", () => {
    render(<CalendarEventChip event={quarter} style={gridStyle} />)
    const box = screen.getByText('Stretch').parentElement!.parentElement!
    expect(box.parentElement).toBe(trigger())
    expect(box).toHaveClass('[container-type:size]', 'flex-1', 'min-h-[1lh]', 'leading-tight')
  })

  it("the box carries the title's reserve and text-less band, read on the chip's container", () => {
    render(<CalendarEventChip event={{ ...quarter, locked: true }} style={gridStyle} />)
    const row = screen.getByText('Stretch').parentElement!
    const box = row.parentElement!
    expect(box).toHaveClass('pr-4', '[@container(max-width:calc(2.15em_-_4.02px))]:sr-only')
    // A query on the row would read the box, not the chip: the row holds no width band.
    expect(row.className).not.toMatch(/@container\(max-width|(^|\s)pr-/)
  })

  it('a tall chip has no size container', () => {
    const { container } = render(
      <CalendarEventChip
        event={{ ...quarter, end: '2026-05-04T08:00:00' }}
        style={{ ...gridStyle, height: '7%' }}
      />,
    )
    expect(container.querySelector('[class*="[container-type:size]"]')).toBeNull()
  })

  it('at a large hourHeight a WeekCalendarView short chip gets the same two-line row', () => {
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-03"
        hourHeight={96}
        events={[{ ...quarter, end: '2026-05-04T07:20:00' }]}
      />,
    )
    const row = screen.getByText('Stretch').parentElement!
    expect(row).toHaveClass('h-[1lh]', `${TWO_LINES}:h-auto`)
    expect(row.parentElement).toHaveClass('[container-type:size]')
    // The chip itself stays the view's inline-size container, so its width bands are unchanged.
    expect(trigger().parentElement).toHaveClass('[container-type:inline-size]')
  })
})

describe('#344: the default popover shows the streak', () => {
  it('a one-line chip whose time wraps away still shows its streak in the popover', async () => {
    render(<CalendarEventChip event={{ ...quarter, streak: 12 }} style={gridStyle} />)
    await userEvent.click(trigger())
    const dialog = screen.getByRole('dialog', { name: 'Stretch' })
    const streak = within(dialog).getByText('12-day streak')
    expect(streak).toBeVisible()
    expect(streak).not.toHaveClass('sr-only')
    // A flame beside it, decorative: the text carries the meaning.
    const icon = streak.parentElement!.querySelector('svg')!
    expect(icon).toHaveAttribute('aria-hidden', 'true')
  })

  it('sits after the time and before the location', async () => {
    render(
      <CalendarEventChip event={{ ...quarter, streak: 3, location: 'Gym' }} style={gridStyle} />,
    )
    await userEvent.click(trigger())
    const dialog = screen.getByRole('dialog', { name: 'Stretch' })
    const time = within(dialog).getByText('7:00–7:15 AM')
    const streak = within(dialog).getByText('3-day streak')
    const location = within(dialog).getByText('Gym')
    expect(time.compareDocumentPosition(streak) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(streak.compareDocumentPosition(location) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows on a standalone chip too, which draws no streak of its own', async () => {
    render(<CalendarEventChip event={{ ...quarter, streak: 5 }} style={{ position: 'static' }} />)
    await userEvent.click(trigger())
    expect(
      within(screen.getByRole('dialog', { name: 'Stretch' })).getByText('5-day streak'),
    ).toBeVisible()
  })

  it.each([0, undefined])('no streak line at streak %s', async (streak) => {
    render(<CalendarEventChip event={{ ...quarter, streak }} style={gridStyle} />)
    await userEvent.click(trigger())
    expect(within(screen.getByRole('dialog', { name: 'Stretch' })).queryByText(/streak/)).toBeNull()
  })
})
