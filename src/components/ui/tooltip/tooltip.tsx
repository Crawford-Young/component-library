import * as React from 'react'
import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import { cn } from '@/lib/utils'

const TooltipProvider = ({
  delayDuration = 300,
  ...props
}: React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Provider>) => (
  <TooltipPrimitive.Provider delayDuration={delayDuration} {...props} />
)
TooltipProvider.displayName = 'TooltipProvider'

const Tooltip = TooltipPrimitive.Root
const TooltipTrigger = TooltipPrimitive.Trigger

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        'z-50 overflow-hidden rounded',
        'bg-surface-raised border border-border',
        'px-2.5 py-1.5 text-xs text-foreground max-w-xs',
        'motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95',
        'motion-safe:data-[side=bottom]:slide-in-from-top-1',
        'motion-safe:data-[side=top]:slide-in-from-bottom-1',
        'motion-safe:data-[side=left]:slide-in-from-right-1',
        'motion-safe:data-[side=right]:slide-in-from-left-1',
        '[animation-duration:100ms]',
        'motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
))
TooltipContent.displayName = 'TooltipContent'

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
