import { cleanup, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GhostEvent } from './ghost-event'

describe('GhostEvent time label', () => {
  it('rounds a fractional slot to the minute in the label (#387)', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={40 + 2 / 3} endSlot={44 + 1 / 3} hourStart={8} hourCount={14} />
      </div>,
    )
    expect(screen.getByTestId('ghost-event').textContent).toBe('10:10 – 11:05')
  })

  it('shows time label when endSlot - startSlot >= 2', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={36} endSlot={40} hourStart={8} hourCount={14} />
      </div>,
    )
    const ghost = screen.getByTestId('ghost-event')
    expect(ghost.textContent).toContain('9:00')
    expect(ghost.textContent).toContain('10:00')
  })

  it('does not show time label when endSlot - startSlot < 2', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={36} endSlot={37} hourStart={8} hourCount={14} />
      </div>,
    )
    const ghost = screen.getByTestId('ghost-event')
    expect(ghost.textContent).toBe('')
  })

  it('formats half-hour correctly in time label', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={36} endSlot={42} hourStart={8} hourCount={14} />
      </div>,
    )
    const ghost = screen.getByTestId('ghost-event')
    expect(ghost.textContent).toContain('9:00')
    expect(ghost.textContent).toContain('10:30')
  })

  it('formats noon correctly (slot 48 = 12:00)', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={48} endSlot={52} hourStart={0} hourCount={24} />
      </div>,
    )
    const ghost = screen.getByTestId('ghost-event')
    expect(ghost.textContent).toContain('12:00')
  })
})

describe('GhostEvent label prop', () => {
  it('renders label text when label prop is provided', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={36} endSlot={40} hourStart={8} hourCount={14} label="Copy" />
      </div>,
    )
    expect(screen.getByTestId('ghost-event').textContent).toContain('Copy')
  })

  it('does not render label text when label prop is absent', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={36} endSlot={40} hourStart={8} hourCount={14} />
      </div>,
    )
    expect(screen.getByTestId('ghost-event').textContent).not.toContain('Copy')
  })
})

describe('GhostEvent colorHex (#277)', () => {
  function renderGhost(props: Partial<React.ComponentProps<typeof GhostEvent>>): HTMLElement {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={36} endSlot={40} hourStart={8} hourCount={14} {...props} />
      </div>,
    )
    return screen.getByTestId('ghost-event')
  }

  it('paints the custom colour with the readable text colour, over the named colour', () => {
    const ghost = renderGhost({ color: 'blue', colorHex: '#F6BF26' })
    expect(ghost).toHaveStyle({ backgroundColor: '#f6bf26', color: '#000000' })
  })

  it('keeps its position style alongside the colour', () => {
    const ghost = renderGhost({ colorHex: '#039BE5' })
    expect(ghost.style.top).not.toBe('')
    expect(ghost.style.height).not.toBe('')
  })

  it('dims no text, custom or named (#279): no opacity on the frame or a label', () => {
    for (const props of [{ colorHex: '#039BE5' }, { color: 'blue' as const, label: 'Recur' }]) {
      const ghost = renderGhost(props)
      expect(ghost.className).not.toMatch(/(^|\s)opacity-/)
      expect(ghost.querySelector('span')!.className).not.toMatch(/(^|\s)opacity-/)
      cleanup()
    }
  })

  it('draws its dashed border in the text colour, which contrasts with any fill (#279)', () => {
    for (const props of [{ colorHex: '#FFFFFF' }, { color: 'blue' as const }]) {
      const ghost = renderGhost(props)
      expect(ghost.className).toContain('border-current')
      expect(ghost.className).not.toContain('border-foreground')
      cleanup()
    }
  })

  it('falls back to the named colour variant for an invalid colorHex', () => {
    const ghost = renderGhost({ color: 'blue', colorHex: 'blue' })
    expect(ghost).toHaveClass('bg-blue-600')
    expect(ghost.style.backgroundColor).toBe('')
  })
})

// #338: in a fixed hour window a drag ghost stays on the grid, like the chip it came from.
describe('GhostEvent clip', () => {
  function ghostBox(startSlot: number, endSlot: number, clip?: boolean): [string, string] {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent
          startSlot={startSlot}
          endSlot={endSlot}
          hourStart={9}
          hourCount={8}
          clip={clip}
        />
      </div>,
    )
    const ghost = screen.getByTestId('ghost-event')
    const box: [string, string] = [ghost.style.top, ghost.style.height]
    cleanup()
    return box
  }

  it('cuts a span crossing the window start at the top of the grid', () => {
    // 7:00-10:00 in a 9am-5pm window.
    expect(ghostBox(28, 40, true)).toEqual(['0%', '12.5%'])
  })

  it('cuts a span crossing the window end at the bottom of the grid', () => {
    // 4:00-7:00pm.
    expect(ghostBox(64, 76, true)).toEqual(['87.5%', '12.5%'])
  })

  it('keeps its time label for the whole span', () => {
    render(
      <div style={{ position: 'relative', height: '800px' }}>
        <GhostEvent startSlot={28} endSlot={40} hourStart={9} hourCount={8} clip />
      </div>,
    )
    expect(screen.getByTestId('ghost-event').textContent).toContain('7:00 – 10:00')
  })

  it('without clip draws past the grid as before', () => {
    expect(ghostBox(28, 40)).toEqual(['-25%', '37.5%'])
  })
})
