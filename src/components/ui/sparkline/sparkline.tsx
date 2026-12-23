import * as React from 'react'
import { cn } from '@/lib/utils'
import { NEUTRAL_COLOR, tokenColor, type ChartToken } from '../chart-parts/chart-parts'

export interface SparklineProps extends Omit<
  React.SVGAttributes<SVGSVGElement>,
  | 'aria-label'
  | 'children'
  | 'color'
  | 'height'
  | 'preserveAspectRatio'
  | 'role'
  | 'values'
  | 'viewBox'
  | 'width'
> {
  /**
   * One value per step (e.g. per day), evenly spaced. `null`, `undefined` and non-finite values
   * are a gap in the line, never zero.
   */
  readonly values: ReadonlyArray<number | null | undefined>
  /** What the line shows, for screen readers (e.g. `Views, last 7 days, up 12%`). */
  readonly label: string
  /**
   * Which `--chart-n` token colours the line (1..6, default 1), or `'current'` for the element's
   * text colour, set with a text class or `style={{ color: 'var(--series-twitch)' }}`. Anything
   * else draws a neutral line.
   */
  readonly color?: ChartToken | 'current'
}

interface Point {
  readonly x: number
  readonly y: number
}

// The view box stretches to the box CSS gives the svg; strokes don't scale with it.
const VIEW = 100
const LINE_WIDTH = 1.5
const DOT_WIDTH = 4
const EMPTY_WIDTH = 1
const EMPTY_DASH = '2 3'

/** Splits the values into runs of neighbours, each point placed in the view box. */
const toRuns = (values: SparklineProps['values']): Point[][] => {
  // A loop, not `Math.min(...values)`: a long series overflows the argument list.
  let min = Number.POSITIVE_INFINITY
  let max = Number.NEGATIVE_INFINITY
  for (const value of values) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  const span = max - min
  const runs: Point[][] = []
  let run: Point[] | null = null
  // `Array.from` turns array holes into `undefined`; `forEach` alone would skip them.
  Array.from(values).forEach((value, i) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      run = null
      return
    }
    const point = {
      x: values.length === 1 ? VIEW / 2 : (i / (values.length - 1)) * VIEW,
      y: span === 0 ? VIEW / 2 : VIEW - ((value - min) / span) * VIEW,
    }
    if (run === null) {
      run = [point]
      runs.push(run)
    } else {
      run.push(point)
    }
  })
  return runs
}

/**
 * A small line for a table cell or list row, scaled to its own lowest and highest value.
 * `className` sets its size (default `h-6 w-24`).
 */
export const Sparkline = React.forwardRef<SVGSVGElement, SparklineProps>(function Sparkline(
  { values, label, color = 1, className, ...props },
  ref,
) {
  const runs = toRuns(values)
  const lines = runs.filter((run) => run.length > 1)
  const stroke = color === 'current' ? 'currentColor' : tokenColor(color)

  return (
    <svg
      {...props}
      ref={ref}
      role="img"
      aria-label={runs.length === 0 ? `${label}: no values` : label}
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      preserveAspectRatio="none"
      // The padding holds the half of a stroke or dot that lies outside the view box.
      className={cn('inline-block h-6 w-24 overflow-visible p-0.5 align-middle', className)}
    >
      {runs.length === 0 && (
        <line
          data-sparkline="empty"
          x1={0}
          x2={VIEW}
          y1={VIEW / 2}
          y2={VIEW / 2}
          stroke={NEUTRAL_COLOR}
          strokeWidth={EMPTY_WIDTH}
          strokeDasharray={EMPTY_DASH}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {lines.length > 0 && (
        <path
          data-sparkline="line"
          d={lines.map((run) => `M${run.map((p) => `${p.x},${p.y}`).join('L')}`).join('')}
          fill="none"
          stroke={stroke}
          strokeWidth={LINE_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {/* A zero-length line with a round cap is a dot that stays round when the box stretches. */}
      {runs
        .filter((run) => run.length === 1)
        .map(([p]) => (
          <line
            key={p.x}
            data-sparkline="point"
            x1={p.x}
            x2={p.x}
            y1={p.y}
            y2={p.y}
            stroke={stroke}
            strokeWidth={DOT_WIDTH}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
    </svg>
  )
})
Sparkline.displayName = 'Sparkline'
