import * as React from 'react'
import * as HoverCardPrimitive from '@radix-ui/react-hover-card'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

function HoverCard({
  openDelay = 300,
  closeDelay = 200,
  ...props
}: React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Root>) {
  return <HoverCardPrimitive.Root openDelay={openDelay} closeDelay={closeDelay} {...props} />
}

const HoverCardTrigger = HoverCardPrimitive.Trigger

const HoverCardContent = React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Content>
>(({ className, align = 'center', sideOffset = 4, ...props }, ref) => (
  <HoverCardPrimitive.Portal>
    <HoverCardPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        'z-50 w-64 rounded-(--radius) border border-border bg-popover p-4 text-popover-foreground shadow-md [--panel-surface:var(--surface)]',
        // Never focused unless a consumer makes it focusable: an outline only then (#318).
        FOCUS_OUTLINE,
        'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95',
        'motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0 motion-safe:data-[state=closed]:zoom-out-95',
        'motion-safe:data-[state=open]:data-[side=bottom]:slide-in-from-top-2',
        'motion-safe:data-[state=open]:data-[side=top]:slide-in-from-bottom-2',
        'motion-safe:data-[state=open]:data-[side=left]:slide-in-from-right-2',
        'motion-safe:data-[state=open]:data-[side=right]:slide-in-from-left-2',
        '[animation-duration:150ms] data-[state=closed]:[animation-duration:100ms]',
        'motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  </HoverCardPrimitive.Portal>
))
HoverCardContent.displayName = 'HoverCardContent'

export { HoverCard, HoverCardTrigger, HoverCardContent }
