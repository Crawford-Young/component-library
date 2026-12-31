import * as React from 'react'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ScoreHistory } from './score-history'

// jsdom lays ResponsiveContainer out at 0x0, so give the chart a fixed size to render the plot.
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>()
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) =>
      React.cloneElement(children, { width: 600, height: 200 } as object),
  }
})

const weeks = [
  { week: 'Apr 28', points: 120 },
  { week: 'May 5', points: 340 },
]

describe('ScoreHistory', () => {
  it('renders chart container', () => {
    const { container } = render(<ScoreHistory weeks={weeks} />)
    expect(container.querySelector('[data-testid="score-history"]')).toBeInTheDocument()
  })

  it('renders with empty data without crashing', () => {
    expect(() => render(<ScoreHistory weeks={[]} />)).not.toThrow()
  })

  it('merges custom className', () => {
    const { container } = render(<ScoreHistory weeks={weeks} className="custom" />)
    expect(container.querySelector('[data-testid="score-history"]')).toHaveClass('custom')
  })
})

describe('ScoreHistory alternatives', () => {
  it('names the chart and its focusable plot', () => {
    render(<ScoreHistory weeks={weeks} />)
    const name = 'Bar chart: points by week, 2 weeks'
    expect(screen.getByRole('group')).toHaveAccessibleName(name)
    expect(screen.getByRole('application')).toHaveAccessibleName(name)
  })

  it('lists every week in a table', () => {
    render(<ScoreHistory weeks={weeks} />)
    const cells = within(screen.getByRole('table')).getAllByRole('cell')
    expect(cells.map((c) => c.textContent)).toEqual(['Apr 28', '120', 'May 5', '340'])
  })

  it('contains the visually hidden table, so it never adds page scroll', () => {
    render(<ScoreHistory weeks={weeks} />)
    expect(screen.getByTestId('score-history')).toHaveClass('relative')
  })
})
