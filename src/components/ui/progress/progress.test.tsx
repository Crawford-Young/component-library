import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Progress } from './progress'

describe('Progress', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders with progressbar role', () => {
    render(<Progress value={50} />)
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
  })

  it('sets aria-valuenow from value prop', () => {
    render(<Progress value={75} />)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75')
  })

  it('renders with default size by default', () => {
    render(<Progress value={50} />)
    expect(screen.getByRole('progressbar').className).toContain('h-1')
  })

  it.each([
    ['sm', 'h-0.5'],
    ['default', 'h-1'],
    ['lg', 'h-2'],
  ] as const)('renders %s size with correct height class', (size, expectedClass) => {
    render(<Progress value={50} size={size} />)
    expect(screen.getByRole('progressbar').className).toContain(expectedClass)
  })

  it('indicator uses transition class for determinate', () => {
    const { container } = render(<Progress value={60} />)
    const indicator = container.querySelector('[data-radix-progress-indicator]') as HTMLElement
    expect(indicator.className).toContain('transition-all')
  })

  it('indicator uses indeterminate animation when no value', () => {
    const { container } = render(<Progress />)
    const indicator = container.querySelector('[data-radix-progress-indicator]') as HTMLElement
    expect(indicator.className).toContain('animate-progress-indeterminate')
  })

  it.each([
    [undefined, 'bg-accent-text'],
    ['default', 'bg-accent-text'],
    ['warning', 'bg-warning-text'],
  ] as const)('tone %s fills the bar with %s', (tone, expectedClass) => {
    const { container } = render(<Progress value={60} tone={tone} />)
    const indicator = container.querySelector('[data-radix-progress-indicator]') as HTMLElement
    expect(indicator).toHaveClass(expectedClass)
    // One fill in normal rendering; the other `bg-` is the forced-colours variant.
    expect(indicator.className.match(/(?<!\S)bg-/g)).toHaveLength(1)
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('tone')
  })

  it.each([
    [60, undefined, 'translateX(-40%)'],
    [3, 4, 'translateX(-25%)'],
    [150, 200, 'translateX(-25%)'],
    [0, 5, 'translateX(-100%)'],
    [5, 5, 'translateX(-0%)'],
    // Radix reports these as invalid; the bar still stays inside its track.
    [9, 5, 'translateX(-0%)'],
    [-1, 5, 'translateX(-100%)'],
    // Radix falls back to 100 for an invalid max.
    [25, 0, 'translateX(-75%)'],
  ])('draws value %s of max %s', (value, max, transform) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(<Progress value={value} max={max} />)
    const indicator = container.querySelector('[data-radix-progress-indicator]') as HTMLElement
    expect(indicator.style.transform).toBe(transform)
  })

  it('passes max to assistive technology', () => {
    render(<Progress value={3} max={4} />)
    const bar = screen.getByRole('progressbar')
    expect(bar).toHaveAttribute('aria-valuemax', '4')
    expect(bar).toHaveAttribute('aria-valuetext', '75%')
  })

  it('forwards ref', () => {
    const ref = { current: null as HTMLDivElement | null }
    render(<Progress ref={ref} value={50} />)
    expect(ref.current).toBeInstanceOf(HTMLDivElement)
  })

  it('merges custom className', () => {
    render(<Progress value={50} className="custom" />)
    expect(screen.getByRole('progressbar').className).toContain('custom')
  })

  it('has correct displayName', () => {
    expect(Progress.displayName).toBeDefined()
  })
})
