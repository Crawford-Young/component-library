import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CalendarEventChip, type CalendarEvent } from './calendar-event-chip'

/*
 * #277: `CalendarEvent.colorHex` paints the chip in an arbitrary colour. A valid value wins over
 * `color`; the text is black or white, whichever reads better on it; an invalid one falls back
 * to `color` and its variant.
 */

const event: CalendarEvent = {
  id: '1',
  title: 'Team standup',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T10:00:00',
  color: 'blue',
}

const style: React.CSSProperties = {
  position: 'absolute',
  top: '10%',
  height: '20%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}

const allHandlers = {
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onToggleComplete: vi.fn(),
  onToggleLock: vi.fn(),
}

function chipRoot(name: RegExp = /^team standup/i): HTMLElement {
  return screen.getByRole('button', { name }).parentElement!
}

/** Suffixes of colour-family utilities that are not colours (alignment, size, style, inherit). */
const NON_COLOUR = new Set([
  'left',
  'right',
  'center',
  'xs',
  'sm',
  'base',
  'inset',
  'none',
  'current',
  'inherit',
  'transparent',
  'solid',
  'dashed',
])

/**
 * Class tokens that set a colour of their own (named, palette or design token: `text-white`,
 * `text-muted-foreground`, `ring-ring`, `bg-…`) or a partial opacity, under any variant prefix
 * (`focus-visible:`, `group-hover:`, container queries …). `currentColor` and full / zero
 * opacity pass: they inherit or toggle visibility.
 */
function colourOrOpacityTokens(el: Element): string[] {
  return Array.from(el.classList).filter((t) => {
    const utility = t.split(':').pop()!
    if (/^opacity-\d+$/.test(utility)) return utility !== 'opacity-0' && utility !== 'opacity-100'
    const m = /^(?:text|bg|ring-offset|ring|border|outline|fill|stroke|decoration)-(.+)$/.exec(
      utility,
    )
    if (m === null) return false
    const value = m[1]!
    // Sizes and widths: text-[9px], ring-2, border-[1.5px], ring-offset-0.
    if (/^[[\d]/.test(value)) return false
    return !NON_COLOUR.has(value)
  })
}

it('the colour guard flags token colours and variant-prefixed ones', () => {
  const el = document.createElement('span')
  el.className =
    'focus-visible:ring-ring text-muted-foreground sm:bg-primary group-hover:opacity-70 ring-current text-[9px] ring-2 focus-visible:ring-inset group-hover:opacity-100 opacity-0'
  expect(colourOrOpacityTokens(el)).toEqual([
    'focus-visible:ring-ring',
    'text-muted-foreground',
    'sm:bg-primary',
    'group-hover:opacity-70',
  ])
})

/** An element's `focus-visible:ring…` classes. */
function focusRingClasses(el: Element): string[] {
  return Array.from(el.classList).filter((t) => t.startsWith('focus-visible:ring'))
}

describe('CalendarEventChip colorHex (#277)', () => {
  it('paints the background from colorHex, winning over color', () => {
    render(<CalendarEventChip event={{ ...event, colorHex: '#039BE5' }} style={style} />)
    expect(chipRoot()).toHaveStyle({ backgroundColor: '#039be5' })
  })

  it('picks black text on a light colour and white text on a dark one', () => {
    const { unmount } = render(
      <CalendarEventChip event={{ ...event, colorHex: '#F6BF26' }} style={style} />,
    )
    expect(chipRoot()).toHaveStyle({ color: '#000000' })
    unmount()
    render(<CalendarEventChip event={{ ...event, colorHex: '#616161' }} style={style} />)
    expect(chipRoot()).toHaveStyle({ color: '#ffffff' })
  })

  it('accepts the #rgb shorthand', () => {
    render(<CalendarEventChip event={{ ...event, colorHex: '#fff' }} style={style} />)
    expect(chipRoot()).toHaveStyle({ backgroundColor: '#ffffff', color: '#000000' })
  })

  it('keeps the caller style (position and size) alongside the colour', () => {
    render(<CalendarEventChip event={{ ...event, colorHex: '#33B679' }} style={style} />)
    expect(chipRoot().style.top).toBe('10%')
    expect(chipRoot().style.height).toBe('20%')
  })

  it.each(['33B679', 'green', '#12345', ''])(
    'falls back to color and its variant for the invalid value %j',
    (colorHex) => {
      render(<CalendarEventChip event={{ ...event, colorHex }} style={style} />)
      const root = chipRoot()
      expect(root).toHaveClass('bg-blue-600', 'text-white')
      expect(root.style.backgroundColor).toBe('')
      expect(root.style.color).toBe('')
    },
  )

  it('without colorHex renders exactly as before: variant classes, no inline colour', () => {
    render(<CalendarEventChip event={event} style={style} />)
    const root = chipRoot()
    expect(root).toHaveClass('bg-blue-600', 'text-white')
    expect(root.style.backgroundColor).toBe('')
  })

  it('nothing inside the chip sets its own text colour, background or partial opacity', () => {
    const { container } = render(
      <CalendarEventChip
        event={{
          ...event,
          colorHex: '#F6BF26',
          completable: true,
          completed: true,
          locked: true,
          streak: 3,
          location: 'Room 4',
        }}
        style={style}
        {...allHandlers}
        allowLockedDrag
        selected
      />,
    )
    const root = chipRoot()
    expect(root).toHaveStyle({ color: '#000000' })
    for (const el of Array.from(root.querySelectorAll('*'))) {
      expect(colourOrOpacityTokens(el), el.outerHTML.slice(0, 120)).toEqual([])
    }
    // The time label is rendered, and inherits.
    expect(container.textContent).toContain('9:00')
  })

  it('the unlocked lock icon is not dimmed on a custom colour', () => {
    const { container } = render(
      <CalendarEventChip
        event={{ ...event, colorHex: '#7986CB' }}
        style={style}
        {...allHandlers}
      />,
    )
    const lockButton = screen.getByRole('button', { name: 'Lock event' })
    expect(lockButton.querySelector('svg')).not.toHaveClass('opacity-70')
    expect(container.querySelector('.opacity-70')).toBeNull()
  })

  it('the unlocked lock icon keeps its dimmed look on a named colour', () => {
    render(<CalendarEventChip event={event} style={style} {...allHandlers} />)
    const lockButton = screen.getByRole('button', { name: 'Lock event' })
    expect(lockButton.querySelector('svg')).toHaveClass('opacity-70')
  })

  it('a one-line short chip inherits the custom colour too', () => {
    render(
      <CalendarEventChip
        event={{ ...event, end: '2026-05-04T09:15:00', colorHex: '#000000' }}
        style={{ ...style, height: '2%' }}
      />,
    )
    const root = chipRoot()
    expect(root).toHaveStyle({ backgroundColor: '#000000', color: '#ffffff' })
    for (const el of Array.from(root.querySelectorAll('*'))) {
      expect(colourOrOpacityTokens(el)).toEqual([])
    }
  })

  describe('focus rings (#277, #288)', () => {
    // Two inset bands: `--ring` at the edge (against the page), the text colour inside it
    // (against the fill). Inset, so the chip clipping its text never cuts them.
    const BANDS = 'shadow-[inset_0_0_0_1px_rgb(var(--ring)),inset_0_0_0_3px_currentColor]'
    const ROOT_RING = `has-[>button:focus-visible]:${BANDS}`
    const OWN_RING = `focus-visible:${BANDS}`

    it.each([
      ['a colorHex', { ...event, colorHex: '#F6BF26' }],
      ['a named colour', event],
    ])('%s chip draws the trigger’s ring on its own root, inside its box', (_, ev) => {
      render(<CalendarEventChip event={ev} style={style} />)
      const trigger = screen.getByRole('button', { name: /^team standup/i })
      expect(trigger.parentElement).toHaveClass(ROOT_RING)
      // The trigger fills the clipping root top to bottom: any ring of its own lost two sides.
      expect(focusRingClasses(trigger)).toEqual([])
      expect(trigger).not.toHaveClass(OWN_RING)
      // Forced colours drop box-shadows; the outline that replaces them sits inside the trigger.
      expect(trigger).toHaveClass('focus-visible:outline-none', 'focus-visible:-outline-offset-2')
    })

    it.each([
      ['a colorHex', { ...event, colorHex: '#7986CB', completable: true }],
      ['a named colour', { ...event, completable: true }],
    ])('every cluster button on %s chip draws the same bands on itself', (_, ev) => {
      render(<CalendarEventChip event={ev} style={style} {...allHandlers} />)
      for (const name of ['Quick edit', 'Quick delete', 'Mark complete', 'Lock event']) {
        const button = screen.getByRole(name === 'Mark complete' ? 'checkbox' : 'button', { name })
        expect(button).toHaveClass(OWN_RING, 'focus-visible:-outline-offset-2')
        expect(focusRingClasses(button)).toEqual([])
      }
    })

    it('a selected chip keeps its outset selection ring beside the focus bands', () => {
      render(<CalendarEventChip event={event} style={style} selected />)
      const root = chipRoot()
      expect(root).toHaveClass('ring-2', 'ring-ring', 'ring-offset-1', ROOT_RING)
    })
  })

  describe('edit form', () => {
    it('with a valid colorHex, no swatch is selected', async () => {
      render(
        <CalendarEventChip
          event={{ ...event, colorHex: '#E67C73' }}
          style={style}
          onEdit={vi.fn()}
        />,
      )
      await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      for (const swatch of screen.getAllByRole('button', { name: /^Color: / })) {
        expect(swatch).toHaveAttribute('aria-pressed', 'false')
      }
    })

    it("picking the event's own named colour still replaces the custom colour", async () => {
      const onEdit = vi.fn()
      render(
        <CalendarEventChip
          event={{ ...event, colorHex: '#E67C73' }}
          style={style}
          onEdit={onEdit}
        />,
      )
      await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      await userEvent.click(screen.getByRole('button', { name: 'Color: blue' }))
      expect(screen.getByRole('button', { name: 'Color: blue' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      const saved = onEdit.mock.calls[0]![0] as CalendarEvent
      expect(saved.color).toBe('blue')
      expect(saved).toHaveProperty('colorHex', undefined)
    })

    it('an invalid colorHex keeps the named colour preselected', async () => {
      render(
        <CalendarEventChip event={{ ...event, colorHex: 'teal' }} style={style} onEdit={vi.fn()} />,
      )
      await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      expect(screen.getByRole('button', { name: 'Color: blue' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    })

    it('saving without touching the swatches keeps colorHex', async () => {
      const onEdit = vi.fn()
      render(
        <CalendarEventChip
          event={{ ...event, colorHex: '#E67C73' }}
          style={style}
          onEdit={onEdit}
        />,
      )
      await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(onEdit).toHaveBeenCalledWith(
        expect.objectContaining({ colorHex: '#E67C73', color: 'blue' }),
      )
    })

    it('picking a different swatch drops colorHex, so the picked colour shows', async () => {
      const onEdit = vi.fn()
      render(
        <CalendarEventChip
          event={{ ...event, colorHex: '#E67C73' }}
          style={style}
          onEdit={onEdit}
        />,
      )
      await userEvent.click(screen.getByRole('button', { name: /^team standup/i }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      await userEvent.click(screen.getByRole('button', { name: 'Color: rose' }))
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      const saved = onEdit.mock.calls[0]![0] as CalendarEvent
      expect(saved.color).toBe('rose')
      // Explicit undefined, so the drop survives a consumer merging the patch into its record.
      expect(saved).toHaveProperty('colorHex', undefined)
      expect(Object.keys(saved)).toContain('colorHex')
    })
  })
})
