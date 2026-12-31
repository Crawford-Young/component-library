import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Switch } from './switch'
import { COARSE_HIT_AREA, COARSE_HIT_AREA_AFTER } from '@/lib/coarse-hit-area'

describe('Switch', () => {
  it('renders with switch role', () => {
    render(<Switch />)
    expect(screen.getByRole('switch')).toBeInTheDocument()
  })

  it('is unchecked by default', () => {
    render(<Switch />)
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  })

  it('can be toggled on', async () => {
    const user = userEvent.setup()
    render(<Switch />)
    await user.click(screen.getByRole('switch'))
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
  })

  it('calls onCheckedChange when toggled', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()
    render(<Switch onCheckedChange={onCheckedChange} />)
    await user.click(screen.getByRole('switch'))
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it('is disabled when disabled prop passed', () => {
    render(<Switch disabled />)
    expect(screen.getByRole('switch')).toBeDisabled()
  })

  it('does not toggle when disabled', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()
    render(<Switch disabled onCheckedChange={onCheckedChange} />)
    await user.click(screen.getByRole('switch'))
    expect(onCheckedChange).not.toHaveBeenCalled()
  })

  it.each([
    ['sm', 'h-4'],
    ['default', 'h-5'],
    ['lg', 'h-6'],
  ] as const)('renders %s size', (size, expectedClass) => {
    render(<Switch size={size} />)
    expect(screen.getByRole('switch').className).toContain(expectedClass)
  })

  it('merges custom className', () => {
    render(<Switch className="my-class" />)
    expect(screen.getByRole('switch').className).toContain('my-class')
  })

  it('forwards ref', () => {
    const ref = { current: null as HTMLButtonElement | null }
    render(<Switch ref={ref} />)
    expect(ref.current).toBeInstanceOf(HTMLButtonElement)
  })

  it('has correct displayName', () => {
    expect(Switch.displayName).toBeDefined()
  })
})

describe('Switch thumb colour (#649)', () => {
  it('uses the switch-thumb token', () => {
    render(<Switch aria-label="Toggle" />)
    expect(screen.getByRole('switch').firstChild).toHaveClass('bg-switch-thumb')
  })
})

describe('Switch touch target', () => {
  it('has the coarse hit area', () => {
    render(<Switch aria-label="s" />)
    // Its side margins are the control's own; the area follows what is drawn in flow.
    const shared = COARSE_HIT_AREA.split(' ').filter((c) => !/:before:(-ms-|me-)/.test(c))
    expect(screen.getByRole('switch')).toHaveClass(...shared, COARSE_HIT_AREA_AFTER)
  })
})
