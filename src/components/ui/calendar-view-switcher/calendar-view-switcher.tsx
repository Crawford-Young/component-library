import * as React from 'react'
import { type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { type toggleVariants } from '@/components/ui/toggle'

/** The calendar range kinds a viewer can switch between. */
export type CalendarViewKind = 'day' | '4day' | 'week' | 'month'

/** Number of day columns for each column-based view (`month` has no fixed count). */
export const CALENDAR_VIEW_DAY_COUNTS: Readonly<Record<'day' | '4day' | 'week', 1 | 4 | 7>> = {
  day: 1,
  '4day': 4,
  week: 7,
}

const ALL_VIEWS: readonly CalendarViewKind[] = ['day', '4day', 'week', 'month']

const DEFAULT_LABELS: Readonly<Record<CalendarViewKind, React.ReactNode>> = {
  day: 'Day',
  '4day': '4 days',
  week: 'Week',
  month: 'Month',
}

export interface CalendarViewSwitcherProps extends Omit<
  React.ComponentPropsWithoutRef<'div'>,
  'defaultValue' | 'dir'
> {
  /** The active view. */
  readonly value: CalendarViewKind
  /** Called with the newly picked view. Never called with an empty value: a view is always selected. */
  readonly onValueChange: (value: CalendarViewKind) => void
  /** Views to offer, in order. Defaults to all four. */
  readonly views?: readonly CalendarViewKind[]
  /** Per-view label overrides. Defaults: "Day", "4 days", "Week", "Month". */
  readonly labels?: Partial<Record<CalendarViewKind, React.ReactNode>>
  /** Item size, forwarded to `ToggleGroup` (including `touch`). */
  readonly size?: VariantProps<typeof toggleVariants>['size']
}

/** Segmented control for the calendar's Day / 4-day / Week / Month view. */
export const CalendarViewSwitcher = React.forwardRef<HTMLDivElement, CalendarViewSwitcherProps>(
  ({ value, onValueChange, views = ALL_VIEWS, labels, size, className, ...props }, ref) => (
    <ToggleGroup
      aria-label="Calendar view"
      {...props}
      ref={ref}
      type="single"
      value={value}
      size={size}
      className={cn(className)}
      onValueChange={(next) => {
        // Radix reports '' when the active item is pressed again; keep the view selected.
        if (next) onValueChange(next as CalendarViewKind)
      }}
    >
      {views.map((view) => (
        <ToggleGroupItem key={view} value={view}>
          {labels?.[view] ?? DEFAULT_LABELS[view]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  ),
)
CalendarViewSwitcher.displayName = 'CalendarViewSwitcher'
