import * as React from 'react'
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group'
import { cn } from '@/lib/utils'
import { COARSE_HIT_AREA, COARSE_HIT_AREA_MARK } from '@/lib/coarse-hit-area'
import { ANY_FOCUS_OUTLINE } from '@/lib/focus'

export const RadioGroup = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Root>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Root className={cn('grid gap-2', className)} {...props} ref={ref} />
))
RadioGroup.displayName = 'RadioGroup'

export const RadioGroupItem = React.forwardRef<
  React.ElementRef<typeof RadioGroupPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof RadioGroupPrimitive.Item>
>(({ className, ...props }, ref) => (
  <RadioGroupPrimitive.Item
    ref={ref}
    className={cn(
      'aspect-square h-4 w-4 rounded-full border border-input text-accent-text',
      `${ANY_FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background`,
      COARSE_HIT_AREA,
      'disabled:cursor-not-allowed disabled:opacity-50',
      'data-[state=checked]:border-accent-text',
      className,
    )}
    {...props}
  >
    <RadioGroupPrimitive.Indicator className={COARSE_HIT_AREA_MARK}>
      <svg
        className="size-2 fill-accent-text animate-radio-dot motion-reduce:animate-none"
        viewBox="0 0 8 8"
        aria-hidden
      >
        <circle cx="4" cy="4" r="4" />
      </svg>
    </RadioGroupPrimitive.Indicator>
  </RadioGroupPrimitive.Item>
))
RadioGroupItem.displayName = 'RadioGroupItem'
