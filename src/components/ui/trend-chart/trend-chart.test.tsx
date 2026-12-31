import * as React from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it, vi } from 'vitest'
import * as barrel from './index'
import { TrendChart, TrendChartTooltip, type TrendChartReference } from './trend-chart'

expect.extend(toHaveNoViolations)

// jsdom lays ResponsiveContainer out at 0x0, so give the chart a fixed size to render the plot.
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>()
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactElement }) =>
      React.cloneElement(children, { width: 600, height: 200 } as object),
  }
})

const data = [
  { week: 'Sep 14', perIssue: null, perPr: undefined, spend: 39.5 },
  { week: 'Oct 5', perIssue: 8.63, perPr: 5.58, spend: 223.8 },
  { week: 'Oct 12', perIssue: 7.58, perPr: 7.58, spend: 218.1 },
]
const series = [
  { key: 'perIssue', label: 'Per issue' },
  { key: 'perPr', label: 'Per PR' },
]
const background = {
  key: 'spend',
  label: 'Total spend',
  format: (v: number): string => `$${Math.round(v)}`,
}
const format = (v: number): string => `$${v.toFixed(2)}`

describe('TrendChart', () => {
  it('labels the plot with a summary of the chart', () => {
    render(<TrendChart data={data} xKey="week" xLabel="Week" series={series} format={format} />)
    expect(screen.getByRole('application')).toHaveAccessibleName(
      'Line chart: Per issue, Per PR by Week, 3 values',
    )
  })

  it('defaults xLabel to xKey', () => {
    render(<TrendChart data={data} xKey="week" series={series} format={format} />)
    expect(screen.getByRole('application')).toHaveAccessibleName(
      'Line chart: Per issue, Per PR by week, 3 values',
    )
  })

  it('renders one legend entry per series with a token-colored swatch', () => {
    render(<TrendChart data={data} xKey="week" series={series} format={format} />)
    const items = within(screen.getByRole('list', { name: 'Legend' })).getAllByRole('listitem')
    expect(items.map((i) => i.textContent)).toEqual(['Per issue', 'Per PR'])
    expect(items[0].querySelector('span')).toHaveClass('bg-chart-1')
    expect(items[1].querySelector('span')).toHaveClass('bg-chart-2')
  })

  it('cycles chart tokens past the palette size', () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ key: `s${i}`, label: `S${i}` }))
    const row = Object.fromEntries([['week', 'w'], ...many.map((s) => [s.key, 1])])
    render(<TrendChart data={[row]} xKey="week" series={many} format={format} />)
    const items = within(screen.getByRole('list', { name: 'Legend' })).getAllByRole('listitem')
    expect(items[6].querySelector('span')).toHaveClass('bg-chart-1')
  })

  it('shows a dash in the table for missing values and formats the rest', () => {
    render(
      <TrendChart
        data={data}
        xKey="week"
        series={series}
        format={format}
        xFormat={(x) => `w/c ${x}`}
      />,
    )
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    const cells = (row: HTMLElement): Array<string | null> =>
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent)
    expect(cells(rows[1])).toEqual(['w/c Sep 14', '—', '—'])
    expect(cells(rows[2])).toEqual(['w/c Oct 5', '$8.63', '$5.58'])
  })

  it('does not coerce a missing value to zero', () => {
    render(<TrendChart data={data} xKey="week" series={series} format={format} />)
    expect(within(screen.getByRole('table')).queryByText('$0.00')).not.toBeInTheDocument()
  })

  it('treats non-numeric values as missing', () => {
    render(
      <TrendChart
        data={[
          { week: 'a', perIssue: 'x', perPr: 3 },
          { week: 'b', perIssue: Number.NaN, perPr: 4 },
        ]}
        xKey="week"
        series={series}
        format={format}
      />,
    )
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(within(rows[1]).getAllByRole('cell')[1]).toHaveTextContent('—')
    expect(within(rows[2]).getAllByRole('cell')[1]).toHaveTextContent('—')
  })

  it('keeps a zero as a real value', () => {
    render(
      <TrendChart
        data={[{ week: 'a', perIssue: 0, perPr: 0 }]}
        xKey="week"
        series={series}
        format={format}
      />,
    )
    expect(screen.queryByText('No data')).not.toBeInTheDocument()
    expect(within(screen.getByRole('table')).getAllByText('$0.00')).toHaveLength(2)
  })

  it('lists the background series in the legend and table with its own formatter', () => {
    render(
      <TrendChart
        data={data}
        xKey="week"
        series={series}
        format={format}
        background={background}
      />,
    )
    const items = within(screen.getByRole('list', { name: 'Legend' })).getAllByRole('listitem')
    expect(items.map((i) => i.textContent)).toEqual(['Per issue', 'Per PR', 'Total spend'])
    expect(items[2].querySelector('span')).toHaveClass('bg-surface-raised')
    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['week', 'Per issue', 'Per PR', 'Total spend'])
    expect(within(table).getByText('$224')).toBeInTheDocument()
    expect(within(table).getByText('$8.63')).toBeInTheDocument()
  })

  it('shows a dash for a missing background value', () => {
    render(
      <TrendChart
        data={[
          { week: 'a', perIssue: 1, perPr: 1 },
          { week: 'b', perIssue: 2, perPr: 2, spend: 9 },
        ]}
        xKey="week"
        series={series}
        format={format}
        background={background}
      />,
    )
    const rows = within(screen.getByRole('table')).getAllByRole('row')
    expect(within(rows[1]).getAllByRole('cell')[3]).toHaveTextContent('—')
  })

  it('shows the empty state for no data', () => {
    render(<TrendChart data={[]} xKey="week" series={series} format={format} />)
    expect(screen.getByText('No data')).toBeInTheDocument()
    expect(screen.queryByRole('application')).not.toBeInTheDocument()
  })

  it('shows the empty state when no line has a numeric value, even with a background', () => {
    render(
      <TrendChart
        data={[{ week: 'a', perIssue: null, perPr: undefined, spend: 40 }]}
        xKey="week"
        series={series}
        format={format}
        background={background}
        emptyMessage="No closed issues"
      />,
    )
    expect(screen.getByText('No closed issues')).toBeInTheDocument()
    expect(screen.queryByRole('application')).not.toBeInTheDocument()
  })

  it('sizes the plot with plotClassName, defaulting to h-48', () => {
    const { rerender } = render(
      <TrendChart data={data} xKey="week" series={series} format={format} />,
    )
    expect(screen.getByRole('application').closest('.w-full')).toHaveClass('h-48')
    rerender(
      <TrendChart data={data} xKey="week" series={series} format={format} plotClassName="h-80" />,
    )
    expect(screen.getByRole('application').closest('.w-full')).toHaveClass('h-80')
    expect(screen.getByRole('application').closest('.w-full')).not.toHaveClass('h-48')
  })

  it('names the background series in the aria-label', () => {
    render(
      <TrendChart
        data={data}
        xKey="week"
        xLabel="Week"
        series={series}
        format={format}
        background={background}
      />,
    )
    expect(screen.getByRole('application')).toHaveAccessibleName(
      'Line chart: Per issue, Per PR, Total spend by Week, 3 values',
    )
  })

  describe('plot', () => {
    const curves = (container: HTMLElement): string[] =>
      Array.from(container.querySelectorAll('.recharts-line-curve')).map(
        (p) => p.getAttribute('d') ?? '',
      )
    const segments = (d: string): number => d.split('M').length - 1
    const one = [{ key: 'a', label: 'A' }]
    const rows = (values: Array<number | null>): Array<Record<string, number | string | null>> =>
      values.map((a, i) => ({ x: String(i), a }))

    it('breaks the line at a missing value', () => {
      const { container } = render(
        <TrendChart data={rows([1, 2, null, 4, 5])} xKey="x" series={one} format={format} />,
      )
      const [d] = curves(container)
      expect(segments(d)).toBe(2)
    })

    it('does not break the line at a real zero', () => {
      const { container } = render(
        <TrendChart data={rows([1, 0, 3, 4])} xKey="x" series={one} format={format} />,
      )
      const [d] = curves(container)
      expect(segments(d)).toBe(1)
    })

    it('hover cursor and active dots use tokens, not recharts defaults', async () => {
      const { container } = render(
        <TrendChart data={rows([1, 2, 3])} xKey="x" series={one} format={format} />,
      )
      const wrapper = container.querySelector('.recharts-wrapper') as HTMLElement
      vi.spyOn(wrapper, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 200))
      fireEvent.mouseMove(wrapper, {
        clientX: 300,
        clientY: 100,
      })
      await waitFor(() =>
        expect(container.querySelector('.recharts-tooltip-cursor')).not.toBeNull(),
      )
      expect(container.querySelector('.recharts-tooltip-cursor')).toHaveAttribute(
        'stroke',
        'rgb(var(--border))',
      )
      expect(container.querySelector('.recharts-active-dot circle')).toHaveAttribute(
        'stroke',
        'rgb(var(--surface))',
      )
    })

    it('draws token colors only, with no recharts default greys or whites', () => {
      const { container } = render(
        <TrendChart
          data={data}
          xKey="week"
          series={series}
          format={format}
          background={background}
        />,
      )
      expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,6}/i)
      expect(container.querySelector('.recharts-cartesian-grid-horizontal')).toBeInTheDocument()
      expect(container.querySelector('.recharts-cartesian-grid-vertical')).not.toBeInTheDocument()
    })
  })

  describe('references', () => {
    const one = [{ key: 'a', label: 'A' }]
    const values = [
      { x: 'one', a: 4 },
      { x: 'two', a: 8 },
    ]
    const props = { data: values, xKey: 'x', series: one, format }
    const target = { label: 'Target', value: 6 }
    const range = { label: 'Healthy range', from: 5, to: 7 }

    const line = (container: HTMLElement): Element | null =>
      container.querySelector('.recharts-reference-line-line')
    const y = (container: HTMLElement): number => Number(line(container)?.getAttribute('y1'))
    /** The band's edges, from its `M x,y h.. v..` path; its layer mounts a frame after the chart. */
    const band = async (container: HTMLElement): Promise<{ top: number; bottom: number }> => {
      const rect = await waitFor(() => {
        const found = container.querySelector('.recharts-reference-area-rect')
        expect(found).not.toBeNull()
        return found as Element
      })
      const d = rect.getAttribute('d') ?? ''
      const [, start, height] = /^M\s*[\d.-]+,([\d.-]+).*?v\s*([\d.-]+)/.exec(d) ?? []
      const ys = [Number(start), Number(start) + Number(height)]
      return { top: Math.min(...ys), bottom: Math.max(...ys) }
    }
    /** The plot's top and bottom, from the grid's outermost lines. */
    const plot = (container: HTMLElement): { top: number; bottom: number } => {
      const ys = Array.from(
        container.querySelectorAll('.recharts-cartesian-grid-horizontal line'),
      ).map((l) => Number(l.getAttribute('y1')))
      return { top: Math.min(...ys), bottom: Math.max(...ys) }
    }
    const legend = (): HTMLElement[] =>
      within(screen.getByRole('list', { name: 'Legend' })).getAllByRole('listitem')

    it('changes nothing when absent or empty', () => {
      const plain = render(<TrendChart {...props} />)
      const empty = render(<TrendChart {...props} references={[]} />)
      const ids = /recharts\d+-clip|:r\w+:|_r_\w+_/g
      expect(empty.container.innerHTML.replace(ids, '')).toBe(
        plain.container.innerHTML.replace(ids, ''),
      )
      expect(line(plain.container)).toBeNull()
      expect(plain.container.querySelector('caption')).toBeNull()
    })

    it('draws a target as a dashed horizontal line at its value', () => {
      const { container } = render(<TrendChart {...props} references={[target]} />)
      const { top, bottom } = plot(container)
      expect(y(container)).toBeCloseTo(bottom - (6 / 8) * (bottom - top))
      expect(line(container)).toHaveAttribute('y2', String(y(container)))
      expect(line(container)).toHaveAttribute('stroke-dasharray')
      expect(line(container)).toHaveAttribute('stroke', 'rgb(var(--foreground))')
    })

    it('draws a band between its two values, whichever order they come in', async () => {
      const { container, rerender } = render(<TrendChart {...props} references={[range]} />)
      const { top, bottom } = plot(container)
      const at = (value: number): number => bottom - (value / 8) * (bottom - top)
      expect((await band(container)).top).toBeCloseTo(at(7))
      expect((await band(container)).bottom).toBeCloseTo(at(5))
      rerender(<TrendChart {...props} references={[{ label: 'Range', from: 7, to: 5 }]} />)
      expect((await band(container)).top).toBeCloseTo(at(7))
      expect((await band(container)).bottom).toBeCloseTo(at(5))
      expect(legend()[1]).toHaveTextContent('Range: $5.00 to $7.00')
    })

    it.each([
      ['above', 40],
      ['below', -40],
    ])('extends the axis to a target %s every value', (_name, value) => {
      const { container } = render(<TrendChart {...props} references={[{ label: 'T', value }]} />)
      const { top, bottom } = plot(container)
      expect(y(container)).toBeGreaterThanOrEqual(top)
      expect(y(container)).toBeLessThanOrEqual(bottom)
    })

    it('extends the axis to both ends of a band', async () => {
      const { container } = render(
        <TrendChart {...props} references={[{ label: 'B', from: -20, to: 30 }]} />,
      )
      const { top, bottom } = plot(container)
      expect((await band(container)).top).toBeGreaterThanOrEqual(top)
      expect((await band(container)).bottom).toBeLessThanOrEqual(bottom)
      const edges = await band(container)
      expect(edges.bottom - edges.top).toBeGreaterThan(0)
    })

    it('scales to the lines, not to the background bars', async () => {
      const { container } = render(
        <TrendChart
          {...props}
          data={values.map((row) => ({ ...row, spend: 900 }))}
          background={background}
          references={[target, range]}
        />,
      )
      const { top, bottom } = plot(container)
      expect(y(container)).toBeCloseTo(bottom - (6 / 8) * (bottom - top))
      expect((await band(container)).top).toBeCloseTo(bottom - (7 / 8) * (bottom - top))
    })

    it('draws a band whose ends are equal as a line', () => {
      const { container } = render(
        <TrendChart {...props} references={[{ label: 'Exactly', from: 6, to: 6 }]} />,
      )
      expect(line(container)).toBeInTheDocument()
      expect(container.querySelector('.recharts-reference-area')).toBeNull()
      expect(legend()[1]).toHaveTextContent('Exactly: $6.00')
    })

    it('lists each reference in the legend with its value and a mark of its own shape', () => {
      render(<TrendChart {...props} references={[target, range]} />)
      expect(legend().map((i) => i.textContent)).toEqual([
        'A',
        'Target: $6.00',
        'Healthy range: $5.00 to $7.00',
      ])
      const [, lineMark, bandMark] = legend().map((i) => i.querySelector('span'))
      expect(lineMark).toHaveClass('border-dashed', 'h-0')
      expect(bandMark).toHaveClass('border-dashed', 'h-2.5')
    })

    it('names each reference in the summary and the table caption', () => {
      render(<TrendChart {...props} references={[target, range]} />)
      expect(screen.getByRole('application')).toHaveAccessibleName(
        'Line chart: A by x, 2 values, Target: $6.00, Healthy range: $5.00 to $7.00',
      )
      expect(screen.getByRole('table')).toHaveAccessibleName(
        'A by x. Target: $6.00, Healthy range: $5.00 to $7.00',
      )
    })

    it('captions the table with what it shows, the background series included', () => {
      render(
        <TrendChart
          {...props}
          xLabel="Week"
          background={background}
          references={[{ label: 'Target', value: 6 }]}
        />,
      )
      expect(screen.getByRole('table')).toHaveAccessibleName(
        'A, Total spend by Week. Target: $6.00',
      )
    })

    it('draws a band over the background bars and under the lines', async () => {
      const { container } = render(
        <TrendChart
          {...props}
          data={values.map((row) => ({ ...row, spend: 900 }))}
          background={background}
          references={[range]}
        />,
      )
      await band(container)
      const rect = container.querySelector('.recharts-reference-area-rect') as Element
      const paintedAfter = (selector: string): boolean => {
        const other = container.querySelector(selector) as Element
        expect(other).not.toBeNull()
        return (other.compareDocumentPosition(rect) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      }
      await waitFor(() => expect(paintedAfter('.recharts-bar-rectangle')).toBe(true))
      expect(paintedAfter('.recharts-line-curve')).toBe(false)
    })

    it('takes a band carrying an undefined value as a band', async () => {
      const { container } = render(
        <TrendChart {...props} references={[{ ...range, value: undefined }]} />,
      )
      await band(container)
      expect(legend()[1]).toHaveTextContent('Healthy range: $5.00 to $7.00')
    })

    it('rejects a reference that is both a line and a band', () => {
      // @ts-expect-error a line has no `from`
      const withFrom: TrendChartReference = { label: 'x', value: 1, from: 0 }
      // @ts-expect-error a line has no `to`
      const withTo: TrendChartReference = { label: 'x', value: 1, to: 2 }
      // @ts-expect-error a band has no `value`
      const withValue: TrendChartReference = { label: 'x', from: 0, to: 2, value: 1 }
      expect([withFrom, withTo, withValue]).toHaveLength(3)
    })

    it('draws several targets, two with the same label included', () => {
      const { container } = render(
        <TrendChart
          {...props}
          references={[
            { label: 'Target', value: 3 },
            { label: 'Target', value: 6 },
          ]}
        />,
      )
      expect(container.querySelectorAll('.recharts-reference-line-line')).toHaveLength(2)
      expect(legend()).toHaveLength(3)
    })

    it.each([
      ['a NaN target', { label: 'Bad', value: Number.NaN }],
      ['an open-ended band', { label: 'Bad', from: 5, to: Number.POSITIVE_INFINITY }],
    ])('leaves out %s everywhere', (_name, bad) => {
      const { container } = render(<TrendChart {...props} references={[bad]} />)
      expect(
        container.querySelector('.recharts-reference-line, .recharts-reference-area'),
      ).toBeNull()
      expect(container).not.toHaveTextContent('Bad')
      expect(screen.getByRole('application')).toHaveAccessibleName('Line chart: A by x, 2 values')
    })

    it('keeps the empty state when no line has a value', () => {
      render(<TrendChart {...props} data={[]} references={[target]} />)
      expect(screen.getByText('No data')).toBeInTheDocument()
    })

    it('draws in token colors only and has no axe violations', async () => {
      const { container } = render(<TrendChart {...props} references={[target, range]} />)
      await band(container)
      expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,6}/i)
      expect(await axe(container)).toHaveNoViolations()
    })
  })

  describe('yDomain', () => {
    const weights = {
      data: [
        { x: 'one', a: 77 },
        { x: 'two', a: 78 },
        { x: 'three', a: 79 },
      ],
      xKey: 'x',
      series: [{ key: 'a', label: 'A' }],
      format: (v: number): string => String(v),
    }
    const ticks = (container: HTMLElement): number[] =>
      Array.from(container.querySelectorAll('.recharts-yAxis-tick-labels text')).map((t) =>
        Number(t.textContent),
      )

    it('starts the axis at zero by default', () => {
      const { container } = render(<TrendChart {...weights} />)
      expect(Math.min(...ticks(container))).toBe(0)
    })

    it('draws the same chart for zero as for the default', () => {
      const ids = /recharts\d+-clip|:r\w+:|_r_\w+_/g
      const plain = render(<TrendChart {...weights} />)
      const zero = render(<TrendChart {...weights} yDomain="zero" />)
      expect(zero.container.innerHTML.replace(ids, '')).toBe(
        plain.container.innerHTML.replace(ids, ''),
      )
    })

    it('fits the axis to the data', () => {
      const { container } = render(<TrendChart {...weights} yDomain="data" />)
      expect(Math.min(...ticks(container))).toBeGreaterThanOrEqual(75)
      expect(Math.min(...ticks(container))).toBeLessThanOrEqual(77)
      expect(Math.max(...ticks(container))).toBeGreaterThanOrEqual(79)
      expect(Math.max(...ticks(container))).toBeLessThanOrEqual(81)
    })

    it('fits the axis to the data and the references', () => {
      const { container } = render(
        <TrendChart
          {...weights}
          yDomain="data"
          references={[{ label: 'Goal', from: 70, to: 75 }]}
        />,
      )
      expect(Math.min(...ticks(container))).toBeGreaterThanOrEqual(65)
      expect(Math.min(...ticks(container))).toBeLessThanOrEqual(70)
      expect(Math.max(...ticks(container))).toBeGreaterThanOrEqual(79)
      expect(Math.max(...ticks(container))).toBeLessThanOrEqual(85)
    })

    it.each([
      [
        'a flat series',
        [
          { x: 'one', a: 77 },
          { x: 'two', a: 77 },
        ],
      ],
      ['a single point', [{ x: 'one', a: 77 }]],
    ])('draws %s', (_name, data) => {
      const { container } = render(<TrendChart {...weights} data={data} yDomain="data" />)
      const dots = container.querySelectorAll('.recharts-line-dot')
      expect(dots).toHaveLength(data.length)
      for (const dot of dots) expect(Number.isFinite(Number(dot.getAttribute('cy')))).toBe(true)
      expect(Math.min(...ticks(container))).toBeLessThanOrEqual(77)
      expect(Math.max(...ticks(container))).toBeGreaterThanOrEqual(77)
    })

    it('keeps the background bars zero-based', () => {
      const { container } = render(
        <TrendChart
          {...weights}
          data={weights.data.map((row, i) => ({ ...row, spend: 900 + i }))}
          background={background}
          yDomain="data"
        />,
      )
      const heights = Array.from(container.querySelectorAll('.recharts-bar-rectangle path'), (p) =>
        Number(p.getAttribute('height')),
      )
      expect(heights).toHaveLength(3)
      expect(Math.min(...heights) / Math.max(...heights)).toBeGreaterThan(0.99)
    })
  })

  it('keeps the tooltip out of the public barrel', () => {
    expect(Object.keys(barrel).sort()).toEqual(['TrendChart'])
  })

  it('merges className and forwards ref and props', () => {
    const ref = React.createRef<HTMLDivElement>()
    render(
      <TrendChart
        ref={ref}
        data={data}
        xKey="week"
        series={series}
        format={format}
        className="custom"
        data-testid="chart"
      />,
    )
    expect(screen.getByTestId('chart')).toHaveClass('custom')
    expect(ref.current).toBe(screen.getByTestId('chart'))
  })

  it('applies className to the empty state too', () => {
    const { container } = render(
      <TrendChart data={[]} xKey="week" series={series} format={format} className="custom" />,
    )
    expect(container.firstChild).toHaveClass('custom')
  })

  it('has a displayName', () => {
    expect(TrendChart.displayName).toBe('TrendChart')
  })
})

describe('TrendChartTooltip', () => {
  const props = { series, background, format, xFormat: (x: string) => `w/c ${x}` }

  it('renders nothing when inactive or empty', () => {
    const { container, rerender } = render(<TrendChartTooltip {...props} active={false} />)
    expect(container).toBeEmptyDOMElement()
    rerender(<TrendChartTooltip {...props} active payload={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('lists formatted values, using the background formatter for the background', () => {
    render(
      <TrendChartTooltip
        {...props}
        active
        label="Oct 5"
        payload={[
          { dataKey: 'spend', value: 223.8 },
          { dataKey: 'perIssue', value: 8.63 },
          { dataKey: 'perPr', value: 5.58 },
        ]}
      />,
    )
    expect(screen.getByText('w/c Oct 5')).toBeInTheDocument()
    expect(screen.getByText('$224')).toBeInTheDocument()
    expect(screen.getByText('$8.63')).toBeInTheDocument()
    expect(screen.getByText('Total spend')).toBeInTheDocument()
  })

  it('shows a dash for a missing value', () => {
    render(
      <TrendChartTooltip
        {...props}
        active
        label="x"
        payload={[{ dataKey: 'perIssue', value: null }]}
      />,
    )
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('skips entries that are neither series nor background, and works without a background', () => {
    render(
      <TrendChartTooltip
        series={series}
        format={format}
        xFormat={(x) => x}
        active
        label="x"
        payload={[
          { dataKey: 'ghost', value: 9 },
          { dataKey: 'spend', value: 5 },
        ]}
      />,
    )
    expect(screen.queryByText('$9.00')).not.toBeInTheDocument()
    expect(screen.queryByText('$5.00')).not.toBeInTheDocument()
  })
})

describe('TrendChart keyboard stop', () => {
  it('names only the focusable plot, and nests it in no img', () => {
    render(
      <TrendChart
        data={[{ x: 'a', v: 1 }]}
        xKey="x"
        series={[{ key: 'v', label: 'V' }]}
        format={String}
      />,
    )
    expect(screen.getByRole('application')).toHaveAccessibleName('Line chart: V by x, 1 values')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()
  })
})
