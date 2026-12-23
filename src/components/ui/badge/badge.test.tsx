import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import { Badge } from './badge'

expect.extend(toHaveNoViolations)

describe('Badge', () => {
  it('renders children', () => {
    render(<Badge>New</Badge>)
    expect(screen.getByText('New')).toBeInTheDocument()
  })

  it('leaves the text colour to the consumer on hover', () => {
    render(<Badge className="bg-surface text-foreground">New</Badge>)
    const badge = screen.getByText('New')
    expect(badge).toHaveClass('text-foreground')
    expect(badge.className).not.toMatch(/hover:text-/)
  })

  it.each([
    ['default', 'bg-primary'],
    ['secondary', 'bg-secondary'],
    ['destructive', 'bg-destructive'],
    ['warning', 'bg-warning'],
    ['success', 'bg-success'],
    ['outline', 'text-foreground'],
  ] as const)('renders %s variant with key class', (variant, expectedClass) => {
    render(<Badge variant={variant}>B</Badge>)
    expect(screen.getByText('B').className).toContain(expectedClass)
  })

  it.each([
    ['success-subtle', 'bg-success/10', 'text-success-text'],
    ['warning-subtle', 'bg-warning/10', 'text-warning-text'],
    ['destructive-subtle', 'bg-destructive/10', 'text-destructive-text'],
    ['info-subtle', 'bg-info/10', 'text-info-text'],
  ] as const)('renders %s as a tint with its *-text token', (variant, tint, text) => {
    render(<Badge variant={variant}>B</Badge>)
    const badge = screen.getByText('B')
    expect(badge).toHaveClass('border-transparent', tint, text)
    expect(badge.className).not.toMatch(/hover:/)
  })

  it('never wraps its label when squeezed', () => {
    render(<Badge>B</Badge>)
    expect(screen.getByText('B').className).toContain('whitespace-nowrap')
  })

  it('merges custom className', () => {
    render(<Badge className="custom-class">B</Badge>)
    expect(screen.getByText('B').className).toContain('custom-class')
  })

  it('passes through HTML attributes', () => {
    render(<Badge data-testid="badge">B</Badge>)
    expect(screen.getByTestId('badge')).toBeInTheDocument()
  })
})

describe('Badge asChild', () => {
  it('renders a div by default', () => {
    render(<Badge>B</Badge>)
    expect(screen.getByText('B').tagName).toBe('DIV')
  })

  it('takes its look on the child element and renders no wrapper', () => {
    render(
      <Badge asChild variant="outline" className="extra">
        <span data-testid="chip">chip</span>
      </Badge>,
    )
    const chip = screen.getByTestId('chip')
    expect(chip.tagName).toBe('SPAN')
    expect(chip).toHaveClass('text-foreground', 'extra', 'rounded-full')
  })

  it('is valid inside a button (no block element in phrasing content)', () => {
    render(
      <button type="button">
        <Badge asChild>
          <span>inside</span>
        </Badge>
      </button>,
    )
    expect(screen.getByRole('button').querySelector('div')).toBeNull()
  })
})

describe('Badge ref', () => {
  it('is a forwardRef component named Badge, so a ref reaches the DOM on React 18 too', () => {
    // React 19 passes `ref` as a plain prop, so a ref test alone cannot catch a missing
    // forwardRef here; the peer range includes React 18, where only forwardRef forwards it.
    expect((Badge as unknown as { $$typeof: symbol }).$$typeof).toBe(
      Symbol.for('react.forward_ref'),
    )
    expect(Badge.displayName).toBe('Badge')
  })

  it('forwards ref to the default div', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(<Badge ref={ref}>B</Badge>)
    expect(ref.current).toBe(screen.getByText('B'))
  })

  it('forwards ref to the asChild element, so it can be a PopoverTrigger child', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <Badge asChild ref={ref}>
        <button type="button">2 need you</button>
      </Badge>,
    )
    expect(ref.current).toBe(screen.getByRole('button', { name: '2 need you' }))
  })
})

describe('Badge - axe', () => {
  it('has no axe violations in the success variant', async () => {
    const { container } = render(<Badge variant="success">Checks passed</Badge>)
    expect(await axe(container)).toHaveNoViolations()
  })
})

describe('Badge hover', () => {
  it.each([
    ['default', 'bg-accent-hover'],
    ['secondary', 'bg-secondary/80'],
    ['destructive', 'bg-destructive-hover'],
    ['warning', 'bg-warning/80'],
    ['success', 'bg-success/80'],
  ] as const)('%s changes on hover only as a link or button', (variant, fill) => {
    render(<Badge variant={variant}>B</Badge>)
    const badge = screen.getByText('B')
    expect(badge).toHaveClass(`[:is(a,button)&]:hover:${fill}`)
    expect(badge.className).not.toMatch(/(^|\s)hover:/)
  })
})
