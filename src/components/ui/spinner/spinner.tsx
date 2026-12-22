import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const spinnerVariants = cva(
  'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
  {
    variants: {
      size: {
        sm: 'h-4 w-4',
        md: 'h-6 w-6',
        lg: 'h-8 w-8',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
)

/**
 * @deprecated Use `BorderTrace` instead; `Spinner` is removed in the next major. Prop by prop:
 * - `size="sm" | "md" | "lg"` (16 / 24 / 32px, default `md`): the same `size` on `BorderTrace`
 * - the ring shape: `shape="circle"` (`BorderTrace` defaults to `square`)
 * - `aria-label` (default "Loading"): `label`, same default; both have `role="status"`
 * - shown at once: `appearDelayMs={0}` (`BorderTrace` waits 150ms by default)
 * - `className`, `style` and other span props: passed through the same way
 *
 * No equivalent: `Spinner` takes the text colour (`currentColor`), `BorderTrace` is always the
 * accent. On a filled control, wrap the control in `TraceBorder` instead.
 */
export interface SpinnerProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof spinnerVariants> {}

/**
 * @deprecated Use `BorderTrace` (standalone, `shape="circle"` for a ring) or `TraceBorder` (around a
 * control); removed in the next major. `SpinnerProps` lists the replacement for each prop.
 */
export function Spinner({ className, size, ...props }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(spinnerVariants({ size }), className)}
      {...props}
    />
  )
}
