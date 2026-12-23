import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { FOCUS_OUTLINE } from '@/lib/focus'

// A hover colour reads as "clickable", so only a badge that is itself a link or button has one.
const badgeVariants = cva(
  `inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background`,
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground [:is(a,button)&]:hover:bg-accent-hover',
        secondary:
          'border-transparent bg-secondary text-secondary-foreground [:is(a,button)&]:hover:bg-secondary/80',
        destructive:
          'border-transparent bg-destructive text-destructive-foreground [:is(a,button)&]:hover:bg-destructive-hover',
        warning:
          'border-transparent bg-warning text-warning-foreground [:is(a,button)&]:hover:bg-warning/80',
        success:
          'border-transparent bg-success text-success-foreground [:is(a,button)&]:hover:bg-success/80',
        outline: 'text-foreground',
        // Tinted, for a label that should not compete with a solid one.
        'success-subtle': 'border-transparent bg-success/10 text-success-text',
        'warning-subtle': 'border-transparent bg-warning/10 text-warning-text',
        'destructive-subtle': 'border-transparent bg-destructive/10 text-destructive-text',
        'info-subtle': 'border-transparent bg-info/10 text-info-text',
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export type BadgeProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof badgeVariants> & {
    /** Render the badge look on the child element (e.g. a span, where a div is invalid). */
    asChild?: boolean
  }

export const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'div'
    return <Comp ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />
  },
)
Badge.displayName = 'Badge'

export { badgeVariants }
