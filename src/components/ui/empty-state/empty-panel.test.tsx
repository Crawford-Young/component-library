import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import { Button } from '@/components/ui/button'
import { EmptyPanel } from './empty-panel'

expect.extend(toHaveNoViolations)

describe('EmptyPanel', () => {
  it('is a bordered surface panel around its message', () => {
    render(<EmptyPanel message="No sessions yet" data-testid="panel" />)
    expect(screen.getByTestId('panel')).toHaveClass(
      'rounded-xl',
      'border',
      'border-border',
      'bg-surface',
      '[--panel-surface:var(--surface)]',
    )
    expect(screen.getByText('No sessions yet')).toHaveClass('text-foreground')
  })

  it.each([
    [undefined, 'py-12', 'py-6'],
    ['panel', 'py-12', 'py-6'],
    ['compact', 'py-6', 'py-12'],
  ] as const)('size %s pads with %s', (size, on, off) => {
    render(<EmptyPanel size={size} message="Empty" data-testid="panel" />)
    expect(screen.getByTestId('panel')).toHaveClass(on)
    expect(screen.getByTestId('panel')).not.toHaveClass(off, 'py-16')
  })

  it.each([
    ['panel', 'size-6'],
    ['compact', 'size-5'],
  ] as const)('caps the %s icon box at %s and hides it from assistive tech', (size, box) => {
    render(<EmptyPanel size={size} message="Empty" icon={<svg data-testid="icon" />} />)
    const wrapper = screen.getByTestId('icon').parentElement!
    expect(wrapper).toHaveClass(box, '[&>svg]:size-full')
    expect(wrapper).toHaveAttribute('aria-hidden', 'true')
    expect(wrapper).not.toHaveClass('border-dashed')
  })

  it('renders description and action slots only when given', () => {
    const { rerender } = render(<EmptyPanel message="Empty" data-testid="panel" />)
    expect(screen.getByTestId('panel').querySelectorAll('p')).toHaveLength(1)
    rerender(
      <EmptyPanel
        message={<strong>Empty</strong>}
        description="Import a calendar to begin."
        action={<Button size="sm">Import</Button>}
      />,
    )
    expect(screen.getByText('Import a calendar to begin.')).toHaveClass('text-muted-foreground')
    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument()
  })

  it.each([null, false])('draws no icon box or description for %s', (empty) => {
    render(<EmptyPanel message="Empty" icon={empty} description={empty} data-testid="panel" />)
    expect(screen.getByTestId('panel').querySelector('[aria-hidden]')).toBeNull()
    expect(screen.getByTestId('panel').querySelectorAll('p')).toHaveLength(1)
  })

  it('merges className and forwards native props and a ref', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(<EmptyPanel ref={ref} message="Empty" className="bg-background" role="status" />)
    expect(ref.current).toBe(screen.getByRole('status'))
    expect(ref.current).toHaveClass('bg-background')
    expect(ref.current).not.toHaveClass('bg-surface')
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <EmptyPanel message="Empty" icon={<svg />} action={<Button>Add</Button>} />,
    )
    expect(await axe(container)).toHaveNoViolations()
  })
})
