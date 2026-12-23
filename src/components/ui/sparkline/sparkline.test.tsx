import * as React from 'react'
import { render, screen } from '@testing-library/react'
import { axe, toHaveNoViolations } from 'jest-axe'
import { describe, expect, it } from 'vitest'
import * as library from '@/index'
import { Sparkline } from './sparkline'

expect.extend(toHaveNoViolations)

interface Point {
  readonly x: number
  readonly y: number
}

/** The drawn line's runs, each a list of points read from the path's M / L commands. */
const runs = (container: HTMLElement): Point[][] =>
  (container.querySelector('[data-sparkline="line"]')?.getAttribute('d') ?? '')
    .split('M')
    .filter((run) => run !== '')
    .map((run) =>
      run.split('L').map((pair) => {
        const [x, y] = pair.split(',').map(Number)
        return { x, y }
      }),
    )

const dots = (container: HTMLElement): Point[] =>
  Array.from(container.querySelectorAll('[data-sparkline="point"]')).map((dot) => ({
    x: Number(dot.getAttribute('x1')),
    y: Number(dot.getAttribute('y1')),
  }))

const VIEW = 100

describe('Sparkline', () => {
  it('draws one line through the values, evenly spaced, highest value at the top', () => {
    const { container } = render(<Sparkline label="Views" values={[0, 10, 5]} />)
    expect(runs(container)).toEqual([
      [
        { x: 0, y: VIEW },
        { x: 50, y: 0 },
        { x: VIEW, y: 50 },
      ],
    ])
    expect(dots(container)).toEqual([])
  })

  it('scales to its own lowest and highest value, not to zero', () => {
    const { container } = render(<Sparkline label="Views" values={[100, 110]} />)
    expect(runs(container)[0].map((p) => p.y)).toEqual([VIEW, 0])
  })

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
  ])('breaks the line at a %s value instead of drawing it as zero', (_name, missing) => {
    const { container } = render(<Sparkline label="Views" values={[2, 4, missing, 4, 2]} />)
    expect(runs(container)).toEqual([
      [
        { x: 0, y: VIEW },
        { x: 25, y: 0 },
      ],
      [
        { x: 75, y: 0 },
        { x: VIEW, y: VIEW },
      ],
    ])
  })

  it('keeps a real zero on the line', () => {
    const { container } = render(<Sparkline label="Views" values={[4, 0, 4]} />)
    expect(runs(container)).toHaveLength(1)
    expect(runs(container)[0][1]).toEqual({ x: 50, y: VIEW })
  })

  it('draws a lone value between gaps as a dot in its own place', () => {
    const { container } = render(<Sparkline label="Views" values={[1, 2, null, 3, null]} />)
    expect(runs(container)).toHaveLength(1)
    expect(dots(container)).toEqual([{ x: 75, y: 0 }])
  })

  it('draws a dot wider than the line, round at any width', () => {
    const { container } = render(<Sparkline label="Views" values={[1, 2, null, 3]} />)
    const line = container.querySelector('[data-sparkline="line"]')
    const dot = container.querySelector('[data-sparkline="point"]')
    expect(dot).toHaveAttribute('stroke-linecap', 'round')
    expect(Number(dot?.getAttribute('stroke-width'))).toBeGreaterThan(
      Number(line?.getAttribute('stroke-width')),
    )
    for (const mark of [line, dot])
      expect(mark).toHaveAttribute('vector-effect', 'non-scaling-stroke')
  })

  it('runs a flat series through the middle', () => {
    const { container } = render(<Sparkline label="Views" values={[7, 7, 7]} />)
    expect(runs(container)[0].map((p) => p.y)).toEqual([50, 50, 50])
  })

  it('draws a single value as a centered dot', () => {
    const { container } = render(<Sparkline label="Views" values={[7]} />)
    expect(runs(container)).toEqual([])
    expect(dots(container)).toEqual([{ x: 50, y: 50 }])
  })

  it('breaks the line at an array hole', () => {
    const values = new Array<number>(4)
    values[0] = 1
    values[2] = 3
    values[3] = 1
    const { container } = render(<Sparkline label="Views" values={values} />)
    expect(runs(container)).toHaveLength(1)
    expect(dots(container)).toHaveLength(1)
  })

  it.each([
    ['no values', []],
    ['only gaps', [null, undefined, null]],
  ])('draws a dashed neutral baseline for %s and says so', (_name, values) => {
    const { container } = render(<Sparkline label="Views" values={values} />)
    expect(runs(container)).toEqual([])
    expect(dots(container)).toEqual([])
    const baseline = container.querySelector('[data-sparkline="empty"]')
    expect(baseline).toHaveAttribute('stroke', 'rgb(var(--muted-foreground))')
    expect(baseline).toHaveAttribute('stroke-dasharray')
    expect(screen.getByRole('img')).toHaveAccessibleName('Views: no values')
  })

  it('draws no baseline once there is a value', () => {
    const { container } = render(<Sparkline label="Views" values={[1, 2]} />)
    expect(container.querySelector('[data-sparkline="empty"]')).toBeNull()
  })

  it('is an image named by its label', () => {
    render(<Sparkline label="Views, last 7 days, up 12%" values={[1, 2]} />)
    expect(screen.getByRole('img')).toHaveAccessibleName('Views, last 7 days, up 12%')
  })

  it('requires a label', () => {
    // @ts-expect-error label is required
    render(<Sparkline values={[1, 2]} />)
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

  it('draws in chart-1 by default and in the token it is given', () => {
    const { container, rerender } = render(<Sparkline label="Views" values={[1, 2, null, 3]} />)
    const strokes = (): Array<string | null> =>
      Array.from(container.querySelectorAll('[data-sparkline]')).map((m) =>
        m.getAttribute('stroke'),
      )
    expect(strokes()).toEqual(['rgb(var(--chart-1))', 'rgb(var(--chart-1))'])
    rerender(<Sparkline label="Views" values={[1, 2, null, 3]} color={4} />)
    expect(strokes()).toEqual(['rgb(var(--chart-4))', 'rgb(var(--chart-4))'])
  })

  it.each([0, 7, 1.5, Number.NaN])('draws in a neutral color for invalid color %s', (color) => {
    const { container } = render(<Sparkline label="Views" values={[1, 2]} color={color as never} />)
    expect(container.querySelector('[data-sparkline="line"]')).toHaveAttribute(
      'stroke',
      'rgb(var(--muted-foreground))',
    )
  })

  it('strokes the line and dots with the text color for color "current"', () => {
    const { container } = render(
      <Sparkline
        label="Views"
        values={[1, 2, null, 3]}
        color="current"
        style={{ color: 'rgb(1, 2, 3)' }}
      />,
    )
    expect(
      Array.from(container.querySelectorAll('[data-sparkline]'), (m) => m.getAttribute('stroke')),
    ).toEqual(['currentColor', 'currentColor'])
  })

  it('keeps the baseline neutral for color "current"', () => {
    const { container } = render(<Sparkline label="Views" values={[]} color="current" />)
    expect(container.querySelector('[data-sparkline="empty"]')).toHaveAttribute(
      'stroke',
      'rgb(var(--muted-foreground))',
    )
  })

  it('takes its size from className, not width or height props', () => {
    // @ts-expect-error size is set with className
    const sized = <Sparkline label="Views" values={[1, 2]} width={200} />
    // @ts-expect-error size is set with className
    const tall = <Sparkline label="Views" values={[1, 2]} height={40} />
    expect([sized, tall]).toHaveLength(2)
  })

  it('stretches its view box to the box it is given', () => {
    render(<Sparkline label="Views" values={[1, 2]} />)
    expect(screen.getByRole('img')).toHaveAttribute('preserveAspectRatio', 'none')
  })

  it('draws a series far longer than an argument list allows', () => {
    const length = 500_000
    const values = Array.from({ length }, (_, i) => i % 2)
    const { container } = render(<Sparkline label="Views" values={values} />)
    const d = container.querySelector('[data-sparkline="line"]')?.getAttribute('d') ?? ''
    expect(d.startsWith(`M0,${VIEW}L`)).toBe(true)
    expect(d.endsWith(`L${VIEW},0`)).toBe(true)
  })

  it('merges className over its default size, and forwards ref and props', () => {
    const ref = React.createRef<SVGSVGElement>()
    render(
      <Sparkline ref={ref} label="Views" values={[1, 2]} className="w-full" data-testid="spark" />,
    )
    const svg = screen.getByTestId('spark')
    expect(ref.current).toBe(svg)
    expect(svg).toHaveClass('w-full', 'h-6')
    expect(svg).not.toHaveClass('w-24')
  })

  it('has no axe violations', async () => {
    const { container } = render(<Sparkline label="Views" values={[1, null, 2]} />)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('is exported from the library entry and has a displayName', () => {
    expect(library.Sparkline).toBe(Sparkline)
    expect(Sparkline.displayName).toBe('Sparkline')
  })
})
