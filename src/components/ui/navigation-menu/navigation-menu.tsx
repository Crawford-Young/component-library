import * as React from 'react'
import * as NavigationMenuPrimitive from '@radix-ui/react-navigation-menu'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ANY_FOCUS_OUTLINE, MENU_ITEM_FOCUS_OUTLINE } from '@/lib/focus'

/** Keyboard focus ring of the trigger and the links. */
const FOCUS_RING = 'focus-visible:ring-2 focus-visible:ring-ring'

const NavigationMenu = React.forwardRef<
  React.ElementRef<typeof NavigationMenuPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Root>
>(({ className, children, ...props }, ref) => (
  <NavigationMenuPrimitive.Root
    ref={ref}
    className={cn('relative z-10 flex max-w-max flex-1 items-center justify-center', className)}
    {...props}
  >
    {children}
    <NavigationMenuViewport />
  </NavigationMenuPrimitive.Root>
))
NavigationMenu.displayName = 'NavigationMenu'

const NavigationMenuList = React.forwardRef<
  React.ElementRef<typeof NavigationMenuPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.List>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.List
    ref={ref}
    className={cn('group flex flex-1 list-none items-center justify-center space-x-1', className)}
    {...props}
  />
))
NavigationMenuList.displayName = 'NavigationMenuList'

const NavigationMenuItem = NavigationMenuPrimitive.Item

const NavigationMenuTrigger = React.forwardRef<
  React.ElementRef<typeof NavigationMenuPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <NavigationMenuPrimitive.Trigger
    ref={ref}
    className={cn(
      'group inline-flex h-9 w-max items-center justify-center rounded',
      'bg-background px-4 py-2 text-sm font-medium text-foreground',
      'hover:bg-item-hover hover:text-foreground',
      `focus:bg-item-hover focus:text-foreground ${ANY_FOCUS_OUTLINE}`,
      FOCUS_RING,
      'disabled:pointer-events-none disabled:opacity-50',
      'data-[active]:bg-item-hover data-[state=open]:bg-item-hover',
      'transition-colors duration-150',
      className,
    )}
    {...props}
  >
    {children}
    <ChevronDown
      className={cn(
        'relative top-[1px] ml-1 size-3 transition-transform duration-200',
        'group-data-[state=open]:rotate-180',
      )}
      aria-hidden="true"
    />
  </NavigationMenuPrimitive.Trigger>
))
NavigationMenuTrigger.displayName = 'NavigationMenuTrigger'

const NavigationMenuContent = React.forwardRef<
  React.ElementRef<typeof NavigationMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Content>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.Content
    ref={ref}
    className={cn(
      'left-0 top-0 w-full md:absolute md:w-auto',
      'motion-safe:data-[motion^=from-]:animate-in motion-safe:data-[motion^=from-]:fade-in-0',
      'motion-safe:data-[motion^=to-]:animate-out motion-safe:data-[motion^=to-]:fade-out-0',
      'motion-safe:data-[motion^=from-]:data-[motion=from-end]:slide-in-from-right-52',
      'motion-safe:data-[motion^=from-]:data-[motion=from-start]:slide-in-from-left-52',
      'motion-safe:data-[motion^=to-]:data-[motion=to-end]:slide-out-to-right-52',
      'motion-safe:data-[motion^=to-]:data-[motion=to-start]:slide-out-to-left-52',
      'motion-reduce:animate-none',
      className,
    )}
    {...props}
  />
))
NavigationMenuContent.displayName = 'NavigationMenuContent'

const NavigationMenuLink = React.forwardRef<
  React.ElementRef<typeof NavigationMenuPrimitive.Link>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Link>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.Link
    ref={ref}
    className={cn(
      `block select-none rounded p-3 leading-none no-underline ${MENU_ITEM_FOCUS_OUTLINE}`,
      'text-sm text-foreground transition-colors duration-150',
      'hover:bg-item-hover hover:text-foreground',
      'focus:bg-item-hover focus:text-foreground',
      // Inset: the viewport clips its overflow, which would cut an outer ring.
      `${FOCUS_RING} focus-visible:ring-inset`,
      className,
    )}
    {...props}
  />
))
NavigationMenuLink.displayName = 'NavigationMenuLink'

const NavigationMenuViewport = React.forwardRef<
  React.ElementRef<typeof NavigationMenuPrimitive.Viewport>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Viewport>
>(({ className, ...props }, ref) => (
  <div className="absolute left-0 top-full flex justify-center">
    <NavigationMenuPrimitive.Viewport
      ref={ref}
      className={cn(
        'origin-top-center relative mt-1.5 h-[var(--radix-navigation-menu-viewport-height)]',
        'w-full overflow-hidden rounded-lg border border-border bg-surface shadow-lg',
        'md:w-[var(--radix-navigation-menu-viewport-width)]',
        'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95',
        'motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0 motion-safe:data-[state=closed]:zoom-out-95',
        '[animation-duration:200ms]',
        'motion-reduce:animate-none',
        className,
      )}
      {...props}
    />
  </div>
))
NavigationMenuViewport.displayName = 'NavigationMenuViewport'

const NavigationMenuIndicator = React.forwardRef<
  React.ElementRef<typeof NavigationMenuPrimitive.Indicator>,
  React.ComponentPropsWithoutRef<typeof NavigationMenuPrimitive.Indicator>
>(({ className, ...props }, ref) => (
  <NavigationMenuPrimitive.Indicator
    ref={ref}
    className={cn(
      'top-full z-[1] flex h-1.5 items-end justify-center overflow-hidden',
      'motion-safe:data-[state=visible]:animate-in motion-safe:data-[state=visible]:fade-in-0',
      'motion-safe:data-[state=hidden]:animate-out motion-safe:data-[state=hidden]:fade-out-0',
      '[animation-duration:200ms]',
      'motion-reduce:animate-none',
      className,
    )}
    {...props}
  >
    <div className="relative top-[60%] h-2 w-2 rotate-45 rounded-tl-sm bg-border shadow-md" />
  </NavigationMenuPrimitive.Indicator>
))
NavigationMenuIndicator.displayName = 'NavigationMenuIndicator'

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuIndicator,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  NavigationMenuViewport,
}
