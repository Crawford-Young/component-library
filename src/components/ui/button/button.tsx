import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

// Forced colours (Windows High Contrast) replace the fill, which is all that draws these buttons.
const FORCED_EDGE = 'forced-colors:border'

const buttonVariants = cva(
  `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded text-sm font-medium ring-offset-background transition-colors ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50`,
  {
    variants: {
      variant: {
        default: `bg-primary text-primary-foreground hover:bg-accent-hover ${FORCED_EDGE}`,
        destructive: `bg-destructive text-destructive-foreground hover:bg-destructive-hover ${FORCED_EDGE}`,
        outline: 'border border-input bg-background hover:bg-accent hover:text-accent-foreground',
        secondary: `bg-secondary text-secondary-foreground hover:bg-secondary/80 ${FORCED_EDGE}`,
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-accent-subtle-foreground underline-offset-4 hover:underline dark:text-accent-text',
      },
      size: {
        default: `h-10 px-4 py-2 ${COARSE_TARGET}`,
        xs: `h-7 gap-1 rounded px-2 text-xs [&_svg]:size-3.5 [&_svg]:shrink-0 ${COARSE_TARGET}`,
        sm: `h-8 rounded px-3 ${COARSE_TARGET}`,
        lg: 'h-11 rounded px-8',
        icon: `h-10 w-10 ${COARSE_TARGET}`,
        touch: 'h-24 min-w-24 gap-3 rounded-lg px-6 text-lg [&_svg]:size-6 [&_svg]:shrink-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return (
      <Comp ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
    )
  },
)
Button.displayName = 'Button'

export { buttonVariants }
