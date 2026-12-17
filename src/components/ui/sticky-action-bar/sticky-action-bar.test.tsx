import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from '@/components/ui/button'
import { StickyActionBar } from './sticky-action-bar'

describe('StickyActionBar', () => {
  it('renders its children in a row', () => {
    render(
      <StickyActionBar data-testid="bar">
        <Button>Cancel</Button>
        <Button>Save</Button>
      </StickyActionBar>,
    )
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    expect(screen.getByTestId('bar').className).toContain('flex')
  })

  it('sticks to the bottom and honours the safe-area inset', () => {
    render(<StickyActionBar data-testid="bar" />)
    const { className } = screen.getByTestId('bar')
    expect(className).toContain('sticky')
    expect(className).toContain('bottom-0')
    expect(className).toContain('env(safe-area-inset-bottom)')
    expect(className).toContain('pl-[max(1rem,env(safe-area-inset-left))]')
    expect(className).toContain('pr-[max(1rem,env(safe-area-inset-right))]')
    expect(className).toContain('flex-wrap')
    expect(className).toContain('border-t')
    expect(className).toContain('bg-background')
  })

  it('merges className, passes props through and forwards the ref', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <StickyActionBar ref={ref} className="custom" data-testid="bar" id="x">
        <Button>Save</Button>
      </StickyActionBar>,
    )
    const bar = screen.getByTestId('bar')
    expect(bar).toBe(ref.current)
    expect(bar).toHaveClass('custom', 'sticky')
    expect(bar).toHaveAttribute('id', 'x')
  })
})
