import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'
import { cva, type VariantProps } from 'class-variance-authority'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_FILL_ACTIVE } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

const Tabs = TabsPrimitive.Root

// Wraps, and grows, when the tabs do not fit on one row; a list set to scroll stays on one.
const tabsListVariants = cva('inline-flex flex-wrap items-center [&.overflow-x-auto]:flex-nowrap', {
  variants: {
    variant: {
      default: 'h-auto min-h-10 w-full border-b border-border gap-0',
      // 2px above and below: the 36px triggers make a 40px list.
      pills: 'h-auto min-h-10 rounded-lg bg-muted px-1 py-0.5 gap-1',
    },
  },
  defaultVariants: { variant: 'default' },
})

export type TabsListProps = React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants>

const TabsList = React.forwardRef<React.ElementRef<typeof TabsPrimitive.List>, TabsListProps>(
  ({ className, variant, ...props }, ref) => (
    <TabsPrimitive.List
      ref={ref}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  ),
)
TabsList.displayName = 'TabsList'

const tabsTriggerVariants = cva(
  [
    'inline-flex items-center justify-center whitespace-nowrap px-4 py-2 text-sm font-medium',
    'ring-offset-background transition-all motion-reduce:transition-none',
    `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        default: [
          'relative text-muted-foreground',
          'after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:rounded-full after:bg-transparent',
          'data-[state=active]:text-foreground',
          'data-[state=active]:after:bg-accent forced-colors:data-[state=active]:after:bg-[color:Highlight]',
        ],
        pills: [
          'rounded text-muted-foreground',
          'data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs',
          FORCED_FILL_ACTIVE,
        ],
      },
    },
    defaultVariants: { variant: 'default' },
  },
)

export type TabsTriggerProps = React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> &
  VariantProps<typeof tabsTriggerVariants>

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps
>(({ className, variant, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(tabsTriggerVariants({ variant }), className)}
    {...props}
  />
))
TabsTrigger.displayName = 'TabsTrigger'

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'mt-4 ring-offset-background',
      `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
      className,
    )}
    {...props}
  />
))
TabsContent.displayName = 'TabsContent'

export { Tabs, TabsContent, TabsList, TabsTrigger }
