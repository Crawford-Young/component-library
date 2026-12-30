import * as React from 'react'
import * as SwitchPrimitive from '@radix-ui/react-switch'
import { cva, type VariantProps } from 'class-variance-authority'
import { COARSE_HIT_AREA, COARSE_HIT_AREA_AFTER } from '@/lib/coarse-hit-area'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

const switchVariants = cva(
  [
    'peer inline-flex shrink-0 cursor-pointer items-center rounded-full',
    'border-2 border-transparent',
    `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background`,
    'disabled:cursor-not-allowed disabled:opacity-50',
    'transition-colors',
    'data-[state=checked]:border-accent-text data-[state=checked]:bg-accent data-[state=unchecked]:bg-input',
    'forced-colors:data-[state=checked]:bg-[color:Highlight]',
  ],
  {
    variants: {
      size: {
        sm: 'h-4 w-7',
        default: 'h-5 w-9',
        lg: 'h-6 w-11',
      },
    },
    defaultVariants: { size: 'default' },
  },
)

// The hit area follows the thumb in the row: back by the thumb's width and the 7px of side reach.
const hitAreaVariants = cva(COARSE_HIT_AREA_AFTER, {
  variants: {
    size: {
      sm: '[@media(pointer:coarse)]:before:-ms-5 [@media(pointer:coarse)]:before:me-[calc(-100%+0.25rem)]',
      default:
        '[@media(pointer:coarse)]:before:-ms-6 [@media(pointer:coarse)]:before:me-[calc(-100%+0.5rem)]',
      lg: '[@media(pointer:coarse)]:before:-ms-7 [@media(pointer:coarse)]:before:me-[calc(-100%+0.75rem)]',
    },
  },
  defaultVariants: { size: 'default' },
})

const thumbVariants = cva(
  [
    'pointer-events-none block rounded-full bg-switch-thumb shadow-lg ring-0',
    'transition-transform duration-200',
    'animate-switch-thumb motion-reduce:animate-none',
    'forced-colors:bg-[color:CanvasText] forced-colors:data-[state=checked]:bg-[color:HighlightText]',
  ],
  {
    variants: {
      size: {
        sm: 'h-3 w-3 data-[state=checked]:translate-x-3 data-[state=unchecked]:translate-x-0',
        default: 'h-4 w-4 data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0',
        lg: 'h-5 w-5 data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0',
      },
    },
    defaultVariants: { size: 'default' },
  },
)

export type SwitchProps = React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> &
  VariantProps<typeof switchVariants>

export const Switch = React.forwardRef<React.ElementRef<typeof SwitchPrimitive.Root>, SwitchProps>(
  ({ className, size, ...props }, ref) => (
    <SwitchPrimitive.Root
      ref={ref}
      className={cn(
        switchVariants({ size }),
        COARSE_HIT_AREA,
        hitAreaVariants({ size }),
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className={cn(thumbVariants({ size }))} />
    </SwitchPrimitive.Root>
  ),
)
Switch.displayName = 'Switch'
