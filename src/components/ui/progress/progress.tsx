import * as React from 'react'
import * as ProgressPrimitive from '@radix-ui/react-progress'
import { cva, type VariantProps } from 'class-variance-authority'
import { FORCED_TRACK, FORCED_TRACK_FILL } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

const progressVariants = cva('relative w-full overflow-hidden rounded-full bg-muted', {
  variants: {
    size: {
      sm: 'h-0.5',
      default: 'h-1',
      lg: 'h-2',
    },
  },
  defaultVariants: { size: 'default' },
})

// The -text tokens, not the plain fills: light --accent and --warning miss 3:1 on the muted track.
const indicatorVariants = cva('h-full w-full rounded-full', {
  variants: {
    tone: {
      default: 'bg-accent-text',
      warning: 'bg-warning-text',
    },
  },
  defaultVariants: { tone: 'default' },
})

const DEFAULT_MAX = 100
const PERCENT = 100

/** How much of the track is left empty, in percent. An invalid `max` falls back like Radix's. */
function remainingPercent(value: number, max: number | undefined): number {
  const total = max !== undefined && max > 0 ? max : DEFAULT_MAX
  return Math.min(Math.max(PERCENT - (value / total) * PERCENT, 0), PERCENT)
}

export type ProgressProps = React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> &
  VariantProps<typeof progressVariants> &
  VariantProps<typeof indicatorVariants>

export const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(({ className, value, max, size, tone, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn(progressVariants({ size }), FORCED_TRACK, className)}
    value={value}
    max={max}
    {...props}
  >
    <ProgressPrimitive.Indicator
      data-radix-progress-indicator=""
      className={cn(
        indicatorVariants({ tone }),
        FORCED_TRACK_FILL,
        value === undefined || value === null
          ? 'animate-progress-indeterminate motion-reduce:animate-none'
          : 'transition-all motion-reduce:transition-none duration-500 ease-out',
      )}
      style={
        value !== undefined && value !== null
          ? { transform: `translateX(-${remainingPercent(value, max)}%)` }
          : undefined
      }
    />
  </ProgressPrimitive.Root>
))
Progress.displayName = 'Progress'
