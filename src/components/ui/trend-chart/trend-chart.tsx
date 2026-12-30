'use client'
import * as React from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { cn } from '@/lib/utils'
import { EmptyState } from '@/components/ui/empty-state'
import {
  ChartLegendList,
  ChartSrTable,
  ChartTooltipCard,
  identity,
  seriesColor,
  swatchClass,
  TICK_STYLE,
  type ChartTooltipRow,
} from '@/components/ui/chart-parts/chart-parts'

const LINE_WIDTH = 2
const DOT_RADIUS = 4
const PLOT_MARGIN = { top: 8, right: 8, left: 0, bottom: 0 } as const
const MISSING = '—'
const LINE_AXIS = 'line'
const BACKGROUND_AXIS = 'background'
// 'zero' is recharts' own default; 'auto' fits both ends to the values, rounded out to nice ticks.
const Y_DOMAINS = { zero: [0, 'auto'], data: ['auto', 'auto'] } as const
const BACKGROUND_SWATCH = 'bg-surface-raised border border-border'
const BORDER = 'rgb(var(--border))'
const REFERENCE_DASH = '6 4'
// Between recharts' bars (300) and lines (400), so background bars don't hide a band.
const BAND_Z_INDEX = 350
const TARGET_SWATCH = 'h-0 w-4 rounded-none border-t-2 border-dashed border-foreground'
const BAND_SWATCH = 'border border-dashed border-muted-foreground bg-muted-foreground/10'

export interface TrendChartSeries {
  readonly key: string
  readonly label: string
}

/** An optional muted bar series behind the lines, on its own hidden axis and formatter. */
export interface TrendChartBackground extends TrendChartSeries {
  readonly format: (value: number) => string
}

/** A horizontal target line at one value. */
export interface TrendChartReferenceLine {
  readonly label: string
  readonly value: number
  readonly from?: never
  readonly to?: never
}

/** A horizontal band between two values, in either order. */
export interface TrendChartReferenceBand {
  readonly label: string
  readonly from: number
  readonly to: number
  readonly value?: never
}

export type TrendChartReference = TrendChartReferenceLine | TrendChartReferenceBand

/** Series values should be numbers; anything else is a gap in the line (never 0). */
export interface TrendChartDatum {
  readonly [key: string]: string | number | null | undefined
}

export interface TrendChartProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** One object per x value, e.g. `{ week: 'Oct 5', perIssue: 8.63, perPr: null }`. */
  readonly data: ReadonlyArray<TrendChartDatum>
  /** Key on each datum holding the x value (categorical, in data order). */
  readonly xKey: string
  /** Human name for the x dimension in the aria-label and table header; defaults to `xKey`. */
  readonly xLabel?: string
  /** Lines; colors cycle through `--chart-1…6`. */
  readonly series: ReadonlyArray<TrendChartSeries>
  /** Formats y-axis ticks and tooltip/table values for the lines; the consumer owns the unit. */
  readonly format: (value: number) => string
  /** Muted bars behind the lines (e.g. total spend that week), with their own formatter. */
  readonly background?: TrendChartBackground
  /**
   * Target lines (`{ label, value }`) and bands (`{ label, from, to }`) on the lines' axis, which
   * extends to show them. Each is named with its formatted value in the legend, the aria-label and
   * the table caption. One with a non-finite value is left out.
   */
  readonly references?: ReadonlyArray<TrendChartReference>
  /**
   * Where the lines' axis runs. `'zero'` (default) always includes zero. `'data'` fits it to the line
   * values and references, for values in a narrow range such as body weight. The axis then no longer
   * starts at zero, so it suits lines, not the `background` bars, whose own hidden axis stays
   * zero-based.
   */
  readonly yDomain?: 'zero' | 'data'
  /** Formats x-axis ticks, tooltip headings and the table rows. */
  readonly xFormat?: (x: string) => string
  readonly emptyMessage?: string
  /** Tailwind classes sizing the plot area; replaces the default `h-48`. */
  readonly plotClassName?: string
}

const toNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

const formatOrDash = (value: number | null, format: (value: number) => string): string =>
  value === null ? MISSING : format(value)

/** Coerces each plotted value to a number or null once, so lines, table and tooltip agree. */
const normalize = (
  data: ReadonlyArray<TrendChartDatum>,
  keys: ReadonlyArray<string>,
): Array<Record<string, string | number | null | undefined>> =>
  data.map((row) => ({ ...row, ...Object.fromEntries(keys.map((k) => [k, toNumber(row[k])])) }))

interface ResolvedReference {
  readonly low: number
  readonly high: number
  /** Label and formatted value(s), e.g. `Target: $6.00`. */
  readonly text: string
}

/** Orders each reference's ends (a line has equal ones) and drops those with a non-finite value. */
const resolveReferences = (
  references: ReadonlyArray<TrendChartReference>,
  format: (value: number) => string,
): ResolvedReference[] =>
  references.flatMap((reference) => {
    const ends = reference.value !== undefined ? [reference.value] : [reference.from, reference.to]
    if (!ends.every(Number.isFinite)) return []
    const low = Math.min(...ends)
    const high = Math.max(...ends)
    const range = low === high ? format(low) : `${format(low)} to ${format(high)}`
    return [{ low, high, text: `${reference.label}: ${range}` }]
  })

interface TooltipEntry {
  readonly dataKey?: unknown
  readonly value?: unknown
}

export interface TrendChartTooltipProps {
  readonly series: ReadonlyArray<TrendChartSeries>
  readonly background?: TrendChartBackground
  readonly format: (value: number) => string
  readonly xFormat: (x: string) => string
  readonly active?: boolean
  readonly label?: unknown
  readonly payload?: ReadonlyArray<TooltipEntry>
}

export function TrendChartTooltip({
  series,
  background,
  format,
  xFormat,
  active,
  label,
  payload,
}: TrendChartTooltipProps): React.JSX.Element | null {
  if (active !== true || payload === undefined || payload.length === 0) return null
  const rows: ChartTooltipRow[] = []
  for (const entry of payload) {
    const value = toNumber(entry.value)
    const index = series.findIndex((s) => s.key === entry.dataKey)
    if (index !== -1) {
      rows.push({
        key: series[index].key,
        label: series[index].label,
        swatch: swatchClass(index),
        text: formatOrDash(value, format),
      })
    } else if (background !== undefined && background.key === entry.dataKey) {
      rows.push({
        key: background.key,
        label: background.label,
        swatch: BACKGROUND_SWATCH,
        text: formatOrDash(value, background.format),
      })
    }
  }
  return <ChartTooltipCard heading={xFormat(String(label))} rows={rows} />
}

export const TrendChart = React.forwardRef<HTMLDivElement, TrendChartProps>(
  (
    {
      data,
      xKey,
      xLabel = xKey,
      series,
      format,
      background,
      references = [],
      yDomain = 'zero',
      xFormat = identity,
      emptyMessage = 'No data',
      plotClassName = 'h-48',
      className,
      ...props
    },
    ref,
  ) => {
    const keys = [
      ...series.map((s) => s.key),
      ...(background === undefined ? [] : [background.key]),
    ]
    const rows = normalize(data, keys)
    const hasData = rows.some((row) => series.some((s) => row[s.key] !== null))
    if (!hasData) {
      return (
        <div ref={ref} className={className} {...props}>
          <EmptyState message={emptyMessage} />
        </div>
      )
    }
    const labels = [
      ...series.map((s) => s.label),
      ...(background === undefined ? [] : [background.label]),
    ]
    const targets = resolveReferences(references, format)
    const targetTexts = targets.map((t) => t.text)
    const name = [
      `Line chart: ${labels.join(', ')} by ${xLabel}, ${rows.length} values`,
      ...targetTexts,
    ].join(', ')
    return (
      <div ref={ref} className={cn('flex w-full flex-col gap-2', className)} {...props}>
        {/* A group, not an img: the plot inside takes keyboard focus. */}
        <div role="group" aria-label={name} className={cn('w-full', plotClassName)}>
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={PLOT_MARGIN} aria-label={name}>
              <CartesianGrid vertical={false} stroke={BORDER} />
              <XAxis
                dataKey={xKey}
                tickFormatter={xFormat}
                tick={TICK_STYLE}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId={LINE_AXIS}
                domain={Y_DOMAINS[yDomain]}
                tickFormatter={format}
                tick={TICK_STYLE}
                axisLine={false}
                tickLine={false}
              />
              {/* Width 0: recharts still gives a hidden axis its place beside the plot, which pushed
                  the lines' tick labels out of the svg. */}
              {background !== undefined && (
                <YAxis yAxisId={BACKGROUND_AXIS} hide width={0} domain={[0, 'auto']} />
              )}
              <Tooltip
                cursor={{ stroke: BORDER }}
                content={
                  <TrendChartTooltip
                    series={series}
                    background={background}
                    format={format}
                    xFormat={xFormat}
                  />
                }
              />
              {background !== undefined && (
                <Bar
                  dataKey={background.key}
                  yAxisId={BACKGROUND_AXIS}
                  fill="rgb(var(--surface-raised))"
                  radius={2}
                  isAnimationActive={false}
                />
              )}
              {targets.map((t, i) =>
                t.low === t.high ? (
                  <ReferenceLine
                    key={i}
                    yAxisId={LINE_AXIS}
                    y={t.low}
                    ifOverflow="extendDomain"
                    stroke="rgb(var(--foreground))"
                    strokeWidth={LINE_WIDTH}
                    strokeDasharray={REFERENCE_DASH}
                  />
                ) : (
                  <ReferenceArea
                    key={i}
                    yAxisId={LINE_AXIS}
                    y1={t.low}
                    y2={t.high}
                    ifOverflow="extendDomain"
                    zIndex={BAND_Z_INDEX}
                    fill="rgb(var(--muted-foreground))"
                    fillOpacity={0.1}
                    stroke="rgb(var(--muted-foreground))"
                    strokeDasharray={REFERENCE_DASH}
                  />
                ),
              )}
              {series.map((s, i) => (
                <Line
                  key={s.key}
                  dataKey={s.key}
                  yAxisId={LINE_AXIS}
                  type="linear"
                  stroke={seriesColor(i)}
                  strokeWidth={LINE_WIDTH}
                  dot={{ r: DOT_RADIUS, fill: seriesColor(i), stroke: seriesColor(i) }}
                  activeDot={{
                    r: DOT_RADIUS,
                    fill: seriesColor(i),
                    stroke: 'rgb(var(--surface))',
                  }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <ChartLegendList
          items={[
            ...series.map((s, i) => ({ key: s.key, label: s.label, swatch: swatchClass(i) })),
            ...(background === undefined
              ? []
              : [{ key: background.key, label: background.label, swatch: BACKGROUND_SWATCH }]),
            ...targets.map((t, i) => ({
              key: `reference-${i}`,
              label: t.text,
              swatch: t.low === t.high ? TARGET_SWATCH : BAND_SWATCH,
            })),
          ]}
        />
        <ChartSrTable
          caption={
            targets.length === 0
              ? undefined
              : `${labels.join(', ')} by ${xLabel}. ${targetTexts.join(', ')}`
          }
          headers={[xLabel, ...labels]}
          rows={rows.map((row) => [
            xFormat(String(row[xKey])),
            ...series.map((s) => formatOrDash(row[s.key] as number | null, format)),
            ...(background === undefined
              ? []
              : [formatOrDash(row[background.key] as number | null, background.format)]),
          ])}
        />
      </div>
    )
  },
)
TrendChart.displayName = 'TrendChart'
