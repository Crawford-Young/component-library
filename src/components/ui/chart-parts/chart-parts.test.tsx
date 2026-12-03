import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import { ChartLegend } from './chart-parts'

expect.extend(toHaveNoViolations)

const ITEMS = [
  { key: 'a', label: 'Opus', swatch: 'bg-chart-1' },
  { key: 'b', label: 'Sonnet', swatch: 'bg-chart-2' },
]

describe('ChartLegend', () => {
  it('renders one list item per entry with its label', () => {
    render(<ChartLegend items={ITEMS} />)
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Opus', 'Sonnet'])
  })

  it('applies each swatch class to a decorative marker', () => {
    render(<ChartLegend items={ITEMS} />)
    const marker = screen.getByText('Opus').querySelector('span')
    expect(marker).toHaveAttribute('aria-hidden', 'true')
    expect(marker?.className).toContain('bg-chart-1')
  })

  it('labels the list "Legend" by default', () => {
    render(<ChartLegend items={ITEMS} />)
    expect(screen.getByRole('list', { name: 'Legend' })).toBeInTheDocument()
  })

  it('lets aria-label be overridden', () => {
    render(<ChartLegend items={ITEMS} aria-label="Models" />)
    expect(screen.getByRole('list', { name: 'Models' })).toBeInTheDocument()
  })

  it('merges className and passes other props through', () => {
    render(<ChartLegend items={ITEMS} className="custom" data-testid="legend" />)
    const list = screen.getByTestId('legend')
    expect(list.className).toContain('custom')
    expect(list.className).toContain('flex-wrap')
  })

  it('forwards its ref to the ul', () => {
    const ref = React.createRef<HTMLUListElement>()
    render(<ChartLegend ref={ref} items={ITEMS} />)
    expect(ref.current).toBeInstanceOf(HTMLUListElement)
  })

  it('has no axe violations', async () => {
    const { container } = render(<ChartLegend items={ITEMS} />)
    expect(await axe(container)).toHaveNoViolations()
  })
})
