import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CalendarEventChip } from './calendar-event-chip'
import type { CalendarEvent } from './calendar-event-chip'

const event: CalendarEvent = {
  id: '1',
  title: 'Team standup',
  start: '2026-05-04T09:00:00',
  end: '2026-05-04T09:30:00',
}

const style: React.CSSProperties = {
  position: 'absolute',
  top: '10%',
  height: '10%',
  left: 'calc(0% + 1px)',
  width: 'calc(100% - 2px)',
}

const strip = (): HTMLElement | null => document.querySelector('[data-hover-edge]')

describe('CalendarEventChip right-edge hover strip', () => {
  it('renders no strip without onEdgeHover', () => {
    render(<CalendarEventChip event={event} style={style} />)
    expect(strip()).toBeNull()
  })

  it('renders an aria-hidden, unfocusable right-edge strip below the quick-action cluster', () => {
    render(<CalendarEventChip event={event} style={style} onEdgeHover={vi.fn()} />)
    const el = strip()!
    expect(el).toHaveAttribute('aria-hidden', 'true')
    expect(el).not.toHaveAttribute('tabindex')
    expect(el.className).toContain('absolute')
    expect(el.className).toContain('right-0')
    // Starts below the 24px quick-action cluster (z-10) on a tall chip, so that cluster never
    // covers it; on a chip under 28px tall it moves up to keep at least 14px, and on a 14px
    // (15-minute) chip it runs the full height (#268).
    expect(el.className).toContain('top-[clamp(0px,calc(100%-14px),24px)]')
    expect(el.className).not.toContain('top-6')
    // Keeps the 6px bottom resize corner from 28px up (a 30-minute chip leaves an 8px strip above
    // it, #263) and gives it back below 22px, where a 15-minute chip needs the whole edge.
    expect(el.className).toContain('bottom-[clamp(0px,calc(100%-22px),6px)]')
    // Over the quick-action cluster (z-10) on a 30-minute chip, where its 24px reaches the strip.
    expect(el.className).toContain('z-20')
    expect(el.className).toContain('w-2')
  })

  it('does not change the chip tab order or accessible name', () => {
    render(<CalendarEventChip event={event} style={style} onEdgeHover={vi.fn()} />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: /^team standup\b/i })).not.toHaveTextContent('Edge')
  })

  it.each(['mouse', 'pen'])('a %s pointer entering the strip reports the chip rect', (type) => {
    const onEdgeHover = vi.fn()
    const chipRect = { left: 10, right: 110, top: 5, bottom: 55, width: 100, height: 50 } as DOMRect
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      return this.classList.contains('group') ? chipRect : ({} as DOMRect)
    })
    render(<CalendarEventChip event={event} style={style} onEdgeHover={onEdgeHover} />)
    fireEvent.pointerEnter(strip()!, { pointerType: type })
    expect(onEdgeHover).toHaveBeenCalledExactlyOnceWith(chipRect)
    vi.restoreAllMocks()
  })

  it('a touch pointer entering the strip reports nothing', () => {
    const onEdgeHover = vi.fn()
    render(<CalendarEventChip event={event} style={style} onEdgeHover={onEdgeHover} />)
    fireEvent.pointerEnter(strip()!, { pointerType: 'touch' })
    expect(onEdgeHover).not.toHaveBeenCalled()
  })

  it('a press on the strip starts a move, never a resize', () => {
    const onMoveStart = vi.fn()
    const onResizeStart = vi.fn()
    render(
      <CalendarEventChip
        event={event}
        style={style}
        onEdgeHover={vi.fn()}
        onMoveStart={onMoveStart}
        onResizeStart={onResizeStart}
      />,
    )
    fireEvent.pointerDown(strip()!, { clientX: 5, clientY: 6 })
    expect(onMoveStart).toHaveBeenCalledExactlyOnceWith(event, 6, 5, false)
    expect(onResizeStart).not.toHaveBeenCalled()
  })

  it('a locked chip (drag blocked) still renders the strip so the freed area works', () => {
    render(
      <CalendarEventChip event={{ ...event, locked: true }} style={style} onEdgeHover={vi.fn()} />,
    )
    expect(strip()).not.toBeNull()
  })

  it('keeps the top and bottom resize strips', () => {
    render(
      <CalendarEventChip
        event={event}
        style={style}
        onEdgeHover={vi.fn()}
        onResizeStart={vi.fn()}
      />,
    )
    expect(document.querySelector('[data-resize="start"]')).not.toBeNull()
    expect(document.querySelector('[data-resize="end"]')).not.toBeNull()
  })
})
