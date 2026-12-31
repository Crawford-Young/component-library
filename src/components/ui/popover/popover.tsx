import * as React from 'react'
import * as PopoverPrimitive from '@radix-ui/react-popover'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

const Popover = PopoverPrimitive.Root
const PopoverTrigger = PopoverPrimitive.Trigger
const PopoverAnchor = PopoverPrimitive.Anchor

const PopoverContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>
>(({ className, align = 'center', sideOffset = 4, ...props }, ref) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        'z-50 min-w-[8rem] bg-surface border border-border rounded-lg shadow-lg p-4 [--panel-surface:var(--surface)]',
        // Radix may focus the box itself: an outline only on keyboard focus (#318).
        FOCUS_OUTLINE,
        'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95',
        'motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0 motion-safe:data-[state=closed]:zoom-out-95',
        'motion-safe:data-[state=open]:data-[side=bottom]:slide-in-from-top-2',
        'motion-safe:data-[state=open]:data-[side=top]:slide-in-from-bottom-2',
        'motion-safe:data-[state=open]:data-[side=left]:slide-in-from-right-2',
        'motion-safe:data-[state=open]:data-[side=right]:slide-in-from-left-2',
        '[animation-duration:150ms] data-[state=closed]:[animation-duration:100ms]',
        'motion-reduce:animate-none',
        // Capped to the room beside the trigger; the floors keep it usable where there is little
        // (px ones, so large text does not grow them). The half-screen height floor lets content on
        // the cramped side overflow, so Radix flips it back to the roomier one. A consumer's own
        // max-w / max-h replaces these.
        'overflow-auto',
        'max-w-[max(var(--radix-popover-content-available-width),min(192px,100vw))]',
        'max-h-[max(var(--radix-popover-content-available-height),min(96px,100dvh),calc(50dvh-2rem))]',
        className,
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
))
PopoverContent.displayName = 'PopoverContent'

export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger }
