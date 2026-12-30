import * as React from 'react'
import * as SliderPrimitive from '@radix-ui/react-slider'
import { cva, type VariantProps } from 'class-variance-authority'
import { COARSE_HIT_AREA, COARSE_HIT_AREA_AFTER } from '@/lib/coarse-hit-area'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_TRACK, FORCED_TRACK_FILL } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

const sliderVariants = cva(
  [
    'relative flex w-full touch-none select-none items-center',
    'data-[disabled]:opacity-50 data-[disabled]:pointer-events-none',
  ],
  {
    variants: {
      size: {
        sm: 'h-1',
        default: 'h-1.5',
        lg: 'h-2',
      },
    },
    defaultVariants: { size: 'default' },
  },
)

// After the full-width track, so back by all of it. No reach past the ends, which would make a
// scroll container around the slider scroll sideways.
const HIT_AREA = `${COARSE_HIT_AREA} ${COARSE_HIT_AREA_AFTER} [@media(pointer:coarse)]:before:w-full [@media(pointer:coarse)]:before:-ms-[100%] [@media(pointer:coarse)]:before:me-0`

const sliderThumbVariants = cva(
  [
    'block rounded-full border-2 border-accent bg-background',
    'ring-offset-background',
    'transition-colors duration-150',
    `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      size: {
        sm: 'size-3',
        default: 'size-4',
        lg: 'size-5',
      },
    },
    defaultVariants: { size: 'default' },
  },
)

export type SliderProps = React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> &
  VariantProps<typeof sliderVariants>

const Slider = React.forwardRef<React.ElementRef<typeof SliderPrimitive.Root>, SliderProps>(
  ({ className, size, 'aria-label': ariaLabel, ...props }, ref) => {
    const value = props.value ?? props.defaultValue ?? [0]
    return (
      <SliderPrimitive.Root
        ref={ref}
        className={cn(sliderVariants({ size }), HIT_AREA, className)}
        {...props}
      >
        <SliderPrimitive.Track
          className={cn(
            'relative h-full w-full grow overflow-hidden rounded-full bg-surface-raised',
            FORCED_TRACK,
          )}
        >
          <SliderPrimitive.Range className={cn('absolute h-full bg-accent', FORCED_TRACK_FILL)} />
        </SliderPrimitive.Track>
        {value.map((_, i) => (
          <SliderPrimitive.Thumb
            key={i}
            aria-label={
              value.length > 1 ? `${ariaLabel ?? 'Value'} ${i + 1}` : (ariaLabel ?? 'Slider')
            }
            className={cn(sliderThumbVariants({ size }))}
          />
        ))}
      </SliderPrimitive.Root>
    )
  },
)
Slider.displayName = 'Slider'

export { Slider }
