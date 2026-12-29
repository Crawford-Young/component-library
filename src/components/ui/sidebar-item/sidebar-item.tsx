'use client'
import * as React from 'react'
import { Slot, Slottable } from '@radix-ui/react-slot'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_FILL } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'
import { PENDING_LABEL, SidebarContext } from '@/components/ui/sidebar/sidebar-context'

export interface SidebarItemProps {
  readonly icon: React.ReactNode
  readonly label: string
  readonly href: string
  readonly isActive?: boolean
  readonly className?: string
  /** Render the consumer's element (e.g. a framework Link) instead of an
      anchor. Item classes + aria-current merge onto the child; the internal
      icon/label markup injects inside it. The child owns navigation (href). */
  readonly asChild?: boolean
  readonly children?: React.ReactNode
}

export function SidebarItem({
  icon,
  label,
  href,
  isActive = false,
  className,
  asChild = false,
  children,
}: SidebarItemProps): React.JSX.Element {
  const { collapsed, pending } = React.useContext(SidebarContext)
  const Comp = asChild ? Slot : 'a'

  return (
    <Comp
      {...(asChild ? {} : { href })}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        // No colour transition: fading text and fill together dips the contrast mid-way.
        'flex items-center rounded-md text-sm font-medium',
        // 44px to a finger: taller for real, and wider past the 39px a collapsed sidebar leaves it.
        'relative [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:before:absolute',
        "[@media(pointer:coarse)]:before:-inset-x-1 [@media(pointer:coarse)]:before:inset-y-0 [@media(pointer:coarse)]:before:content-['']",
        // The scroll margin keeps a ring whole when focus scrolls the item to the nav's edge.
        `scroll-my-1 ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
        isActive
          ? // The ring is close to the accent fill, so a gap in the sidebar's surface sets it off.
            `bg-accent text-accent-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${FORCED_FILL}`
          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
        className,
      )}
    >
      {asChild ? <Slottable>{children}</Slottable> : null}
      {/* Fixed-width slot matches collapsed sidebar width — icon never moves */}
      <span className="flex h-9 w-10 shrink-0 items-center justify-center" aria-hidden="true">
        <span className="h-4 w-4">{icon}</span>
      </span>
      <span
        className={cn(
          // Not `transition-all`: it would fade the inherited text colour.
          'truncate transition-[width,flex-grow,padding,opacity] motion-reduce:transition-none duration-200',
          collapsed ? 'w-0 overflow-hidden opacity-0' : 'flex-1 pr-3',
          pending && PENDING_LABEL,
        )}
      >
        {label}
      </span>
    </Comp>
  )
}
