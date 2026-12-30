import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { WeekCalendarView } from '@/components/ui/week-calendar-view'
import { CalendarEventChip } from './calendar-event-chip'
import type { CalendarEvent } from './calendar-event-chip'

/*
 * Short (under 30 minutes) chips. Layout is class-level here (happy-dom has no layout);
 * `tests/e2e/calendar-chip-short.spec.ts` reads it in a browser.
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

/** As many whole title lines as the chip holds, at least one; one where `round()` is missing. */
const LINES = 'supports-[height:round(down,1px,1px)]:h-[max(1lh,round(down,100%,1lh))]'

describe('#345: a short chip with room for two lines shows its time on the second', () => {
  it('the title row is as many whole lines tall as the chip holds', () => {
    render(<CalendarEventChip event={quarter} style={gridStyle} />)
    const row = screen.getByText('Stretch').parentElement!
    expect(row).toHaveClass('flex-wrap', 'h-[1lh]', 'overflow-hidden', LINES)
    expect(row.parentElement).toBe(trigger())
  })

  // #287: a time wider than the row on line two wrapped there whole but was cut sideways.
  it('the time is whole or gone: a one-line box after a zero-width break opportunity', () => {
    render(<CalendarEventChip event={quarter} style={gridStyle} />)
    const time = screen.getByText('7:00')
    const box = time.parentElement!
    expect(box.parentElement).toBe(screen.getByText('Stretch').parentElement)
    expect(time).toHaveClass('inline-block', 'whitespace-nowrap')
    expect(box).toHaveClass('h-[1lh]', 'min-w-0', 'overflow-hidden', 'text-[9px]')
    const opportunity = box.firstElementChild!
    expect(opportunity.textContent).toBe('\u200b')
    expect(opportunity).toHaveAttribute('aria-hidden', 'true')
    expect(trigger()).toHaveAccessibleName(/^Stretch\s*,\s*7:00–7:15 AM\s*,\s*Monday, May 4$/)
  })

  // No size containment: it zeroed an auto-width chip's intrinsic width (8px of padding).
  it('no element of a short chip is a size container', () => {
    const { container } = render(<CalendarEventChip event={quarter} style={{}} expanded />)
    expect(container.innerHTML).not.toMatch(/container-type:size/)
  })

  it('at a large hourHeight a WeekCalendarView short chip gets the same row', () => {
    render(
      <WeekCalendarView
        defaultWeekStart="2026-05-03"
        hourHeight={100}
        events={[{ ...quarter, end: '2026-05-04T07:20:00' }]}
      />,
    )
    expect(screen.getByText('Stretch').parentElement).toHaveClass('h-[1lh]', LINES)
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
