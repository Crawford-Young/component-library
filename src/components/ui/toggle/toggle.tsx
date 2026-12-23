import * as React from 'react'
import * as TogglePrimitive from '@radix-ui/react-toggle'
import { cva, type VariantProps } from 'class-variance-authority'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_FILL_ON } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

const toggleVariants = cva(
  [
    'inline-flex items-center justify-center rounded text-sm font-medium',
    'ring-offset-background transition-colors',
    'hover:bg-muted hover:text-muted-foreground',
    `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
    'disabled:pointer-events-none disabled:opacity-50',
    // A tint, not the solid accent, so an on toggle does not compete with a primary button. Both
    // variants always have the 1px border, so turning on moves nothing.
    'data-[state=on]:border-accent data-[state=on]:bg-accent-subtle data-[state=on]:text-accent-text',
    // The same by ARIA state: a `TooltipTrigger asChild` around it overwrites `data-state`.
    'aria-pressed:border-accent aria-pressed:bg-accent-subtle aria-pressed:text-accent-text',
    'aria-checked:border-accent aria-checked:bg-accent-subtle aria-checked:text-accent-text',
    FORCED_FILL_ON,
  ],
  {
    variants: {
      variant: {
        default: 'border border-transparent bg-transparent',
        outline: 'border border-input bg-transparent hover:bg-accent hover:text-accent-foreground',
      },
      size: {
        sm: 'h-8 px-2.5',
        default: 'h-10 px-3',
        lg: 'h-11 px-5',
        touch: 'h-24 min-w-24 flex-col gap-1.5 px-3 text-base [&_svg]:size-6 [&_svg]:shrink-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export type ToggleProps = React.ComponentPropsWithoutRef<typeof TogglePrimitive.Root> &
  VariantProps<typeof toggleVariants>

const Toggle = React.forwardRef<React.ElementRef<typeof TogglePrimitive.Root>, ToggleProps>(
  ({ className, variant, size, ...props }, ref) => (
    <TogglePrimitive.Root
      ref={ref}
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  ),
)
Toggle.displayName = 'Toggle'

export { Toggle, toggleVariants }
