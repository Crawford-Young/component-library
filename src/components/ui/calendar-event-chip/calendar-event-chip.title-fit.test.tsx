import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CalendarEventChip } from './calendar-event-chip'
import type { CalendarEvent } from './calendar-event-chip'

/*
 * #297: 0.47.2 (#289) blanked chips that had room for their title's first letter and an
 * ellipsis. A chip now shows its title wherever that claim fits in its text area: the 2.15em claim
 * (2.4em for an emoji first) in em, so it follows the chip's own text size; within 4px of it the
 * trigger reaches 2px into each side padding; a locked chip's
 * resting lock gives way to the title. Only a chip under the claim is a colour block.
 */

const tall: CalendarEvent = {
  id: '1',
  title: 'Water',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T10:00:00',
  location: 'Room 4',
}
const short: CalendarEvent = { ...tall, end: '2026-05-04T09:15:00' }
const locked: CalendarEvent = { ...tall, locked: true }

const gridStyle: React.CSSProperties = {
  position: 'absolute',
  top: '10%',
  height: '12%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}

/** A container query on the chip's content box, whose em is the chip's own font size. */
const below = (width: string): string => `[@container(max-width:${width})]`
/** Not under `above`'s textless edge, and no wider than `max`: the exact complement (#329). */
const afterTextless = (textless: string, max: string): string =>
  `[@container(not_(max-width:${textless}))_and_(max-width:${max})]`

/** Under the claim even with the trigger's 2px reach into the padding: a colour block. */
const TEXTLESS = `${below('calc(2.15em_-_4.02px)')}:sr-only`
const EMOJI_TEXTLESS = `${below('calc(2.4em_-_4.02px)')}:sr-only`
/** Under the claim in the content box: the trigger reaches 2px into each side padding. */
const REACH = [`${below('2.148em')}:-mx-0.5`, `${below('2.148em')}:w-[calc(100%+4px)]`]
const EMOJI_REACH = [`${below('2.398em')}:-mx-0.5`, `${below('2.398em')}:w-[calc(100%+4px)]`]
/** Room for the claim but not for the claim beside the resting lock's 1rem: the lock gives way. */
const LOCK_BAND = afterTextless('calc(2.15em_-_4.02px)', 'calc(2.15em_+_1rem_-_0.02px)')
const EMOJI_LOCK_BAND = afterTextless('calc(2.4em_-_4.02px)', 'calc(2.4em_+_1rem_-_0.02px)')

const trigger = (): HTMLElement => screen.getByRole('button', { name: /^(water|☕)/i })
/** The resting lock indicator: the aria-hidden, tap-through corner span. */
const restingLock = (container: HTMLElement): Element =>
  container.querySelector('span[aria-hidden="true"].pointer-events-none')!

describe('text-less floor (#297)', () => {
  it('clips every text line only under 2.15em less the 4px reach, in em of the chip text', () => {
    render(<CalendarEventChip event={tall} style={gridStyle} />)
    for (const line of [
      screen.getByText('Water'),
      screen.getByText('9:00').parentElement!,
      screen.getByText('Room 4'),
    ]) {
      expect(line).toHaveClass(TEXTLESS)
      expect(line.className).not.toMatch(/@container\(max-width:[\d.]+px\)/)
    }
  })

  it('a locked chip has the same floor: its lock gives way before its title', () => {
    render(<CalendarEventChip event={locked} style={gridStyle} onToggleLock={vi.fn()} />)
    expect(screen.getByText('Water')).toHaveClass(TEXTLESS)
    expect(screen.getByText('9:00').parentElement).toHaveClass(TEXTLESS)
  })

  it.each([
    ['a pictograph', '☕ Coffee'],
    ['a ZWJ sequence', '👩‍💻 Pairing'],
    ['a flag', '🇺🇸 Trip'],
    ['a keycap', '1️⃣ First'],
    ['a pictograph after spaces', '  🏃 Run'],
  ])('an emoji-first title (%s) claims 2.4em', (_, title) => {
    render(<CalendarEventChip event={{ ...tall, title }} style={gridStyle} />)
    const line = screen.getByText(title.trim())
    expect(line).toHaveClass(EMOJI_TEXTLESS)
    expect(line).not.toHaveClass(TEXTLESS)
  })

  it.each([
    ['a letter', 'Water'],
    ['a digit', '1 on 1'],
    ['a symbol', '# Notes'],
  ])('a title starting with %s keeps the 2.15em claim', (_, title) => {
    render(<CalendarEventChip event={{ ...tall, title }} style={gridStyle} />)
    expect(screen.getByText(title)).toHaveClass(TEXTLESS)
  })

  // #337: on one line the title claims its whole text before the time joins it, not just the
  // 2.15em / 2.4em claim; the claim still sets the row's text-less floor.
  it('a one-line emoji-first title claims its whole text; its row keeps the 2.4em floor', () => {
    render(<CalendarEventChip event={{ ...short, title: '☕ Coffee' }} style={gridStyle} />)
    const title = screen.getByText('☕ Coffee')
    expect(title.className).not.toMatch(/(^|\s)basis-/)
    expect(title).not.toHaveClass('grow')
    expect(title.parentElement!.parentElement).toHaveClass(EMOJI_TEXTLESS)
  })

  it('a one-line letter-first title claims its whole text; its row keeps the 2.15em floor', () => {
    render(<CalendarEventChip event={short} style={gridStyle} />)
    expect(screen.getByText('Water').className).not.toMatch(/(^|\s)basis-/)
    expect(screen.getByText('Water').parentElement!.parentElement).toHaveClass(TEXTLESS)
  })
})

describe('trigger reach under the claim (#297)', () => {
  it('reaches 2px into each side padding below 2.15em of content box, and only there', () => {
    render(<CalendarEventChip event={tall} style={gridStyle} />)
    expect(trigger()).toHaveClass(...REACH, 'w-full')
    // Never a plain margin: a standalone chip, outside a container, renders as before.
    expect(trigger().className).not.toMatch(/(^|\s)-mx-/)
  })

  it('an emoji-first title reaches below 2.4em', () => {
    render(<CalendarEventChip event={{ ...tall, title: '☕ Coffee' }} style={gridStyle} />)
    expect(trigger()).toHaveClass(...EMOJI_REACH)
    expect(trigger()).not.toHaveClass(REACH[0]!)
  })
})

describe('the resting lock gives way to the title (#297)', () => {
  it('hides, and the title drops its lock reserve, where the lock would cost the title', () => {
    const { container } = render(
      <CalendarEventChip event={locked} style={gridStyle} onToggleLock={vi.fn()} />,
    )
    // Important: it outranks the indicator's other display variants and the reserves' `pr-4`.
    expect(restingLock(container)).toHaveClass(`${LOCK_BAND}:!hidden`)
    expect(screen.getByText('Water')).toHaveClass('pr-4', `${LOCK_BAND}:!pr-0`)
  })

  it('a one-line locked chip drops the reserve on its title row', () => {
    const { container } = render(
      <CalendarEventChip event={{ ...short, locked: true }} style={gridStyle} />,
    )
    expect(restingLock(container)).toHaveClass(`${LOCK_BAND}:!hidden`)
    expect(screen.getByText('Water').parentElement!.parentElement).toHaveClass(`${LOCK_BAND}:!pr-0`)
  })

  it('an emoji-first locked title uses its 2.4em claim', () => {
    const { container } = render(
      <CalendarEventChip event={{ ...locked, title: '☕ Coffee' }} style={gridStyle} />,
    )
    expect(restingLock(container)).toHaveClass(`${EMOJI_LOCK_BAND}:!hidden`)
    expect(screen.getByText('☕ Coffee')).toHaveClass(`${EMOJI_LOCK_BAND}:!pr-0`)
  })

  it('keeps ", locked" in the trigger name', () => {
    render(<CalendarEventChip event={locked} style={gridStyle} onToggleLock={vi.fn()} />)
    expect(trigger()).toHaveAccessibleName(/, locked$/)
  })

  it('an unlocked title has no lock band', () => {
    render(<CalendarEventChip event={tall} style={gridStyle} />)
    expect(screen.getByText('Water').className).not.toContain('!pr-0')
  })
})
