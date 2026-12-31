import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import {
  ChartLegend,
  ChartLegendList,
  ChartSrTable,
  swatchClass,
  tokenClass,
  type ChartLegendItem,
} from './chart-parts'

expect.extend(toHaveNoViolations)

const ITEMS: ReadonlyArray<ChartLegendItem> = [
  { key: 'a', label: 'Opus', color: 1 },
  { key: 'b', label: 'Sonnet', color: 2 },
]

describe('ChartLegend', () => {
  it('renders one list item per entry with its label', () => {
    render(<ChartLegend items={ITEMS} />)
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Opus', 'Sonnet'])
  })

  it.each([0, 7, 1.5, Number.NaN])('draws a neutral swatch for invalid color %s', (color) => {
    render(<ChartLegend items={[{ key: 'k', label: 'Odd', color: color as never }]} />)
    const cls = screen.getByText('Odd').closest('li')?.querySelector('span')?.className ?? ''
    expect(cls).toContain('bg-muted-foreground')
    expect(cls).not.toContain('bg-chart')
  })

  it('does not accept children (the items are the content)', () => {
    // @ts-expect-error children are omitted from ChartLegendProps
    render(<ChartLegend items={ITEMS}>ignored</ChartLegend>)
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('marks each entry with a decorative swatch', () => {
    render(<ChartLegend items={ITEMS} />)
    expect(screen.getByText('Opus').closest('li')?.querySelector('span')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })

  it.each([
    [1, 'bg-chart-1'],
    [2, 'bg-chart-2'],
    [3, 'bg-chart-3'],
    [4, 'bg-chart-4'],
    [5, 'bg-chart-5'],
    [6, 'bg-chart-6'],
  ] as const)('maps color %i to %s', (color, expected) => {
    render(<ChartLegend items={[{ key: 'k', label: 'Only', color }]} />)
    expect(screen.getByText('Only').closest('li')?.querySelector('span')?.className).toContain(
      expected,
    )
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

describe('ChartLegendList (internal)', () => {
  it('applies arbitrary swatch classes', () => {
    render(
      <ChartLegendList items={[{ key: 'bg', label: 'Budget', swatch: 'bg-surface-raised' }]} />,
    )
    expect(screen.getByText('Budget').closest('li')?.querySelector('span')?.className).toContain(
      'bg-surface-raised',
    )
  })
})

describe('ChartSrTable (internal)', () => {
  it('hides a captioned table through a wrapper, since a table ignores a 1px width', () => {
    render(<ChartSrTable caption="Spend by week" headers={['Week']} rows={[['Oct 5']]} />)
    const table = screen.getByRole('table', { name: 'Spend by week' })
    expect(table).not.toHaveClass('sr-only')
    expect(table.parentElement).toHaveClass('sr-only')
    expect(screen.getByRole('cell', { name: 'Oct 5' })).toBeInTheDocument()
  })
})

describe('swatches in forced colours', () => {
  it('keeps the series colour, with a system edge', () => {
    for (const cls of [swatchClass(0), tokenClass(2), tokenClass(9)]) {
      expect(cls).toContain('forced-colors:forced-color-adjust-none')
      expect(cls).toContain('forced-colors:outline-[color:CanvasText]')
    }
  })
})
