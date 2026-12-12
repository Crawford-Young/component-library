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

/** Class tokens that set a colour or a partial opacity, ignoring state variants (`hover:` …). */
function colourOrOpacityTokens(el: Element): string[] {
  return Array.from(el.classList).filter(
    (t) =>
      !t.includes(':') &&
      (/^text-(white|black|[a-z]+-\d{2,3})$/.test(t) ||
        /^bg-/.test(t) ||
        (/^opacity-\d+$/.test(t) && t !== 'opacity-0')),
  )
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

  describe('edit form', () => {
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
      expect(saved).not.toHaveProperty('colorHex')
    })
  })
})
