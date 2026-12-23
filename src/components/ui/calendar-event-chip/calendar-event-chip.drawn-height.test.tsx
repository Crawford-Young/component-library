import * as React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CalendarEventChip, type CalendarEvent } from './calendar-event-chip'
import { ChipDrawnHeightContext } from './drawn-height'

const EVENT: CalendarEvent = {
  id: 'nap',
  title: 'Nap',
  start: '2026-05-04T08:00:00',
  end: '2026-05-04T08:30:00',
  location: 'Back yard',
  description: 'Bring the blanket',
}
const QUARTER: CalendarEvent = { ...EVENT, end: '2026-05-04T08:15:00' }
/** A % height, as the grid passes, over the share a location line needs. */
const GRID_STYLE = { height: '12.5%' }

interface Options {
  readonly event?: CalendarEvent
  readonly expanded?: boolean
  readonly props?: Partial<React.ComponentProps<typeof CalendarEventChip>>
}

function renderAt(
  heightPx: number | null,
  { event = EVENT, expanded = false, props }: Options = {},
): ReturnType<typeof render> {
  return render(
    <ChipDrawnHeightContext.Provider value={heightPx}>
      <CalendarEventChip event={event} style={GRID_STYLE} expanded={expanded} {...props} />
    </ChipDrawnHeightContext.Provider>,
  )
}

const trigger = (): HTMLElement => screen.getByRole('button', { name: /^Nap/ })
/** One line: the title and the time share a row inside the trigger. */
const isOneLine = (): boolean => screen.getByText('Nap').parentElement !== trigger()

describe('CalendarEventChip laid out by its drawn height', () => {
  // 30 minutes at an hourHeight of 28, 48, 54 / 55, 56, 96.
  it.each([
    [14, true],
    [24, true],
    [27, true],
    [27.5, false],
    [28, false],
    [48, false],
  ])('a 30-minute event drawn %spx tall is one line: %s', (heightPx, oneLine) => {
    renderAt(heightPx)
    expect(isOneLine()).toBe(oneLine)
    expect(trigger()).toHaveAccessibleName(/^Nap.*8:00–8:30 AM/)
  })

  it('an event under 30 minutes keeps its one-line layout however tall it is drawn', () => {
    renderAt(60, { event: QUARTER })
    expect(isOneLine()).toBe(true)
  })

  it('no line shrinks, and the line height is the one the layout counts with', () => {
    renderAt(28)
    expect(trigger()).toHaveClass('leading-normal', '[&>*]:shrink-0')
  })

  it.each([
    [28, false],
    [40, false],
    [42, true],
  ])('drawn %spx tall, the location shows: %s', (heightPx, shows) => {
    renderAt(heightPx)
    expect(screen.queryByText('Back yard') !== null).toBe(shows)
  })

  // Title 15px, then the range, location and description lines at 13.5px each.
  it.each([
    [42, null],
    [55, 'line-clamp-1'],
    [68, 'line-clamp-2'],
    [200, 'line-clamp-2'],
  ])('an expanded chip drawn %spx tall clamps its description to %s', (heightPx, clamp) => {
    renderAt(heightPx, { expanded: true })
    const description = screen.queryByText('Bring the blanket')
    if (clamp === null) expect(description).toBeNull()
    else expect(description).toHaveClass(clamp)
  })

  it('a description with no location above it takes the location line', () => {
    renderAt(42, { expanded: true, event: { ...EVENT, location: undefined } })
    expect(screen.getByText('Bring the blanket')).toHaveClass('line-clamp-1')
  })

  // 55px is an hour at the default `hourHeight`; the grid's own % would call that 4%.
  it.each([
    [28, false],
    [40, false],
    [42, true],
    [55, true],
  ])('drawn %spx tall, the subtitle shows: %s', (heightPx, shows) => {
    renderAt(heightPx, {
      event: { ...EVENT, subtitle: '5 exercises, 45 min' },
      props: { style: { height: '4%' } },
    })
    expect(screen.queryByText('5 exercises, 45 min') !== null).toBe(shows)
  })

  it('the subtitle comes first, and the lines under it make room', () => {
    const event = { ...EVENT, subtitle: '5 exercises, 45 min' }
    const { unmount } = renderAt(42, { event, expanded: true })
    expect(screen.queryByText('Back yard')).toBeNull()
    unmount()
    renderAt(68, { event, expanded: true })
    const subtitle = screen.getByText('5 exercises, 45 min')
    expect(subtitle.nextElementSibling).toBe(screen.getByText('Back yard'))
    expect(screen.getByText('Bring the blanket')).toHaveClass('line-clamp-1')
  })

  it('a chip lower than one line scales its text to its height', () => {
    renderAt(10, { event: QUARTER, props: { onToggleLock: vi.fn() } })
    expect(screen.getByText('Nap').parentElement).toHaveStyle({
      fontSize: `${10 / 1.35}px`,
      lineHeight: '10px',
    })
    // The time shares the title's size, so the two share a baseline and a line box.
    expect(screen.getByText('8:00').parentElement).not.toHaveClass('text-[9px]')
  })

  it.each([
    [10, 'h-[1em]'],
    [14, 'h-2.5'],
  ])('the streak flame on a chip drawn %spx tall is %s', (heightPx, size) => {
    const { container } = renderAt(heightPx, { event: { ...QUARTER, streak: 4 } })
    expect(container.querySelector('svg')).toHaveClass(size)
  })

  it('a chip with room for a line keeps the 10px text', () => {
    renderAt(14, { event: QUARTER })
    expect(screen.getByText('Nap').parentElement).not.toHaveAttribute('style')
    expect(screen.getByText('8:00').parentElement).toHaveClass('text-[9px]')
  })

  it('a resting lock on a chip lower than one line stays inside it', () => {
    const { container } = renderAt(7, { event: { ...QUARTER, locked: true } })
    const lock = container.querySelector('svg')!
    expect(lock).toHaveClass('max-h-full')
    expect(lock.parentElement).toHaveClass('max-h-full')
  })

  it('keeps the quick actions while a 24px button fits the chip, not below', () => {
    const props = { onDelete: vi.fn() }
    const { unmount } = renderAt(24, { props })
    expect(screen.getByRole('button', { name: 'Quick delete' })).toBeInTheDocument()
    unmount()
    renderAt(23, { props })
    expect(screen.queryByRole('button', { name: 'Quick delete' })).toBeNull()
  })

  it.each([null, NaN, Infinity, 0])('a drawn height of %s changes nothing', (heightPx) => {
    const { container: plain, unmount } = render(
      <CalendarEventChip event={EVENT} style={GRID_STYLE} expanded />,
    )
    const strip = (html: string): string => html.replace(/radix-[^"]*/g, '')
    const expected = strip(plain.innerHTML)
    unmount()
    const { container } = renderAt(heightPx, { expanded: true })
    expect(strip(container.innerHTML)).toBe(expected)
  })

  it('a chip inside another chip’s popover does not take its height', async () => {
    const user = userEvent.setup()
    renderAt(14, {
      props: {
        renderPopover: () => (
          <CalendarEventChip event={{ ...EVENT, id: 'inner', title: 'Inner' }} style={{}} />
        ),
      },
    })
    await user.click(trigger())
    const inner = await screen.findByRole('button', { name: /^Inner/ })
    expect(screen.getByText('Inner').parentElement).toBe(inner)
    expect(inner).not.toHaveClass('leading-normal')
  })
})
