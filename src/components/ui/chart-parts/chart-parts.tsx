import * as React from 'react'
import { FORCED_SERIES } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

/**
 * Pieces shared by the chart components. Only `ChartLegend` (and its types) is public, through
 * `./index.ts`; everything else here is internal and stays out of the package barrel.
 */

// Literal class names so Tailwind's scanner sees them; order matches seriesColor.
const SWATCH_CLASSES = [
  'bg-chart-1',
  'bg-chart-2',
  'bg-chart-3',
  'bg-chart-4',
  'bg-chart-5',
  'bg-chart-6',
] as const

export const TICK_STYLE = { fontSize: 10, fill: 'rgb(var(--muted-foreground))' } as const

export const seriesColor = (index: number): string =>
  `rgb(var(--chart-${(index % SWATCH_CLASSES.length) + 1}))`

export const swatchClass = (index: number): string =>
  `${SWATCH_CLASSES[index % SWATCH_CLASSES.length]} ${FORCED_SERIES}`

/** The 1-based `--chart-n` token for a series index, cycling through the palette. */
export const tokenOf = (index: number): ChartToken =>
  ((index % SWATCH_CLASSES.length) + 1) as ChartToken

const isToken = (color: number): color is ChartToken =>
  Number.isInteger(color) && color >= 1 && color <= 6

/** Background class for a 1..6 token; anything else (0, 7, NaN, 1.5) gets a neutral fill. */
export const tokenClass = (color: number): string =>
  isToken(color) ? swatchClass(color - 1) : `bg-muted-foreground ${FORCED_SERIES}`

export const NEUTRAL_COLOR = 'rgb(var(--muted-foreground))'

/** Stroke color for a 1..6 token; anything else gets the neutral color, like `tokenClass`. */
export const tokenColor = (color: number): string =>
  isToken(color) ? seriesColor(color - 1) : NEUTRAL_COLOR

export const identity = (x: string): string => x

export interface ChartTooltipRow {
  readonly key: string
  readonly label: string
  readonly swatch: string
  readonly text: string
}

export function ChartTooltipCard({
  heading,
  rows,
}: {
  readonly heading: string
  readonly rows: ReadonlyArray<ChartTooltipRow>
}): React.JSX.Element {
  return (
    <div className="max-w-[min(16rem,65vw)] rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground">
      <p className="mb-1 font-medium [overflow-wrap:anywhere]">{heading}</p>
      <ul className="space-y-0.5">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center justify-between gap-4">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn('inline-block h-2 w-2 shrink-0 rounded-sm', row.swatch)}
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">{row.label}</span>
            </span>
            {/* Shrinks first, down to its longest word, so a wordy value never squeezes the label. */}
            <span className="shrink-[9999] text-right tabular-nums">{row.text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Which `--chart-n` token colours a segment or swatch. The caller picks it so a series keeps its colour across rows. */
export type ChartToken = 1 | 2 | 3 | 4 | 5 | 6

export interface ChartLegendItem {
  readonly key: string
  readonly label: string
  /** Which `--chart-n` token colours the swatch (1..6); same as `InlineStackedBar`'s `color`. Anything else draws a neutral swatch. */
  readonly color: ChartToken
}

export interface ChartLegendProps extends Omit<React.HTMLAttributes<HTMLUListElement>, 'children'> {
  readonly items: ReadonlyArray<ChartLegendItem>
}

/** Internal: a legend entry coloured by an arbitrary background class (e.g. TrendChart's bars). */
export interface ChartLegendSwatchItem {
  readonly key: string
  readonly label: string
  readonly swatch: string
}

export interface ChartLegendListProps extends React.HTMLAttributes<HTMLUListElement> {
  readonly items: ReadonlyArray<ChartLegendSwatchItem>
}

/** Internal legend list over raw swatch classes; the public `ChartLegend` is built on it. */
export const ChartLegendList = React.forwardRef<HTMLUListElement, ChartLegendListProps>(
  ({ items, className, ...props }, ref) => (
    <ul
      aria-label="Legend"
      {...props}
      ref={ref}
      className={cn('flex flex-wrap gap-x-4 gap-y-1 text-xs text-foreground', className)}
    >
      {items.map((item) => (
        <li key={item.key} className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            className={cn(
              'inline-block h-2.5 w-2.5 shrink-0 rounded-sm',
              FORCED_SERIES,
              item.swatch,
            )}
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">{item.label}</span>
        </li>
      ))}
    </ul>
  ),
)
ChartLegendList.displayName = 'ChartLegendList'

export const ChartLegend = React.forwardRef<HTMLUListElement, ChartLegendProps>(
  ({ items, ...props }, ref) => (
    <ChartLegendList
      {...props}
      ref={ref}
      items={items.map((item) => ({
        key: item.key,
        label: item.label,
        swatch: tokenClass(item.color),
      }))}
    />
  ),
)
ChartLegend.displayName = 'ChartLegend'

export function ChartSrTable({
  caption,
  headers,
  rows,
}: {
  readonly caption?: string
  readonly headers: ReadonlyArray<string>
  readonly rows: ReadonlyArray<ReadonlyArray<string>>
}): React.JSX.Element {
  return (
    // The wrapper clips: a table ignores a 1px width and would widen the page.
    <div className="sr-only">
      <table>
        {caption !== undefined && <caption>{caption}</caption>}
        <thead>
          <tr>
            {headers.map((header, i) => (
              <th key={i}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i}>
              {cells.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
