import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Toggle, toggleVariants } from './toggle'

describe('Toggle', () => {
  it('renders children', () => {
    render(<Toggle>Bold</Toggle>)
    expect(screen.getByText('Bold')).toBeInTheDocument()
  })

  it('is a button element', () => {
    render(<Toggle>B</Toggle>)
    expect(screen.getByRole('button')).toBeInTheDocument()
  })

  it('toggles pressed state on click', async () => {
    const user = userEvent.setup()
    render(<Toggle aria-label="bold">B</Toggle>)
    const btn = screen.getByRole('button')
    expect(btn).toHaveAttribute('aria-pressed', 'false')
    await user.click(btn)
    expect(btn).toHaveAttribute('aria-pressed', 'true')
    await user.click(btn)
    expect(btn).toHaveAttribute('aria-pressed', 'false')
  })

  it('applies default variant classes', () => {
    render(<Toggle>B</Toggle>)
    const btn = screen.getByRole('button')
    expect(btn.className).toContain('bg-transparent')
  })

  it('applies outline variant classes', () => {
    render(<Toggle variant="outline">B</Toggle>)
    const btn = screen.getByRole('button')
    expect(btn.className).toContain('border')
  })

  it('applies sm size classes', () => {
    render(<Toggle size="sm">B</Toggle>)
    const btn = screen.getByRole('button')
    expect(btn.className).toContain('h-8')
  })

  it('applies lg size classes', () => {
    render(<Toggle size="lg">B</Toggle>)
    const btn = screen.getByRole('button')
    expect(btn.className).toContain('h-11')
  })

  it.each(['default', 'outline'] as const)(
    'applies touch size classes with %s variant',
    (variant) => {
      render(
        <Toggle size="touch" variant={variant}>
          B
        </Toggle>,
      )
      const cls = screen.getByRole('button').className.split(/\s+/)
      for (const c of [
        'h-24',
        'min-w-24',
        'flex-col',
        'gap-1.5',
        'px-3',
        'text-base',
        '[&_svg]:size-6',
        '[&_svg]:shrink-0',
      ]) {
        expect(cls).toContain(c)
      }
      // touch replaces, not stacks on, the default 40px height
      expect(cls).not.toContain('h-10')
    },
  )

  it('keeps variant styling at touch size', () => {
    render(
      <Toggle size="touch" variant="outline">
        B
      </Toggle>,
    )
    expect(screen.getByRole('button').className).toContain('border')
  })

  it('applies data-[state=on] pressed styling', async () => {
    const user = userEvent.setup()
    render(<Toggle aria-label="bold">B</Toggle>)
    const btn = screen.getByRole('button')
    await user.click(btn)
    expect(btn).toHaveAttribute('data-state', 'on')
  })

  it.each(['default', 'outline'] as const)(
    'marks the on state of %s with a subtle fill, accent text and accent border',
    (variant) => {
      render(<Toggle variant={variant}>B</Toggle>)
      const btn = screen.getByRole('button')
      expect(btn).toHaveClass(
        'data-[state=on]:border-accent',
        'data-[state=on]:bg-accent-subtle',
        'data-[state=on]:text-accent-text',
        'aria-pressed:border-accent',
        'aria-pressed:bg-accent-subtle',
        'aria-pressed:text-accent-text',
        'aria-checked:border-accent',
        'aria-checked:bg-accent-subtle',
        'aria-checked:text-accent-text',
      )
      expect(btn).not.toHaveClass('data-[state=on]:bg-accent')
      expect(btn).not.toHaveClass('data-[state=on]:text-accent-foreground')
    },
  )

  it.each([
    ['default', 'border-transparent'],
    ['outline', 'border-input'],
  ] as const)('%s always has a 1px border, so turning on never shifts layout', (variant, color) => {
    render(<Toggle variant={variant}>B</Toggle>)
    expect(screen.getByRole('button')).toHaveClass('border', color)
  })

  it('forwards ref', () => {
    const ref = { current: null as HTMLButtonElement | null }
    render(<Toggle ref={ref}>B</Toggle>)
    expect(ref.current).toBeInstanceOf(HTMLButtonElement)
  })

  it('toggleVariants is a function', () => {
    expect(typeof toggleVariants).toBe('function')
  })

  it('is disabled when disabled prop is set', () => {
    render(<Toggle disabled>B</Toggle>)
    expect(screen.getByRole('button')).toBeDisabled()
  })
})
