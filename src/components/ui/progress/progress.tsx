import * as React from 'react'
import * as ProgressPrimitive from '@radix-ui/react-progress'
import { cva, type VariantProps } from 'class-variance-authority'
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

export type ProgressProps = React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> &
  VariantProps<typeof progressVariants> &
  VariantProps<typeof indicatorVariants>

export const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(({ className, value, size, tone, ...props }, ref) => (
  <ProgressPrimitive.Root
    ref={ref}
    className={cn(progressVariants({ size }), className)}
    value={value}
    {...props}
  >
    <ProgressPrimitive.Indicator
      data-radix-progress-indicator=""
      className={cn(
        indicatorVariants({ tone }),
        value === undefined || value === null
          ? 'animate-progress-indeterminate motion-reduce:animate-none'
          : 'transition-all motion-reduce:transition-none duration-500 ease-out',
      )}
      style={
        value !== undefined && value !== null
          ? { transform: `translateX(-${100 - value}%)` }
          : undefined
      }
    />
  </ProgressPrimitive.Root>
))
Progress.displayName = 'Progress'
