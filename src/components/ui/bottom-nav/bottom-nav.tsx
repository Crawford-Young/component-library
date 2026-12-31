import * as React from 'react'
import { Slot, Slottable } from '@radix-ui/react-slot'
import { FORCED_FILL } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

/*
 * #245: phone navigation as a bottom tab bar. Below `md` the bar is fixed to the bottom edge,
 * 64px tall plus the bottom safe-area inset (which it pads, so items sit above the home
 * indicator); at `md` and up it is hidden. `AppShell`'s `bottomNav` slot hides the sidebar rail
 * below `md` and pads its main by the same height. The insets are 0 unless the page's viewport
 * meta sets `viewport-fit=cover`.
 */

export interface BottomNavProps extends React.HTMLAttributes<HTMLElement> {
  /** The landmark's name. Default "Main navigation", the `Sidebar` nav's name. */
  readonly 'aria-label'?: string
}

/** Fixed bottom tab bar for phones, for up to 5 `BottomNavItem`s. Hidden at `md` and up. */
export const BottomNav = React.forwardRef<HTMLElement, BottomNavProps>(
  ({ className, 'aria-label': ariaLabel = 'Main navigation', ...props }, ref) => (
    <nav
      ref={ref}
      aria-label={ariaLabel}
      className={cn(
        'fixed inset-x-0 bottom-0 z-40 flex h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden',
        className,
      )}
      {...props}
    />
  ),
)
BottomNav.displayName = 'BottomNav'

interface BottomNavItemBaseProps extends Omit<
  React.AnchorHTMLAttributes<HTMLAnchorElement>,
  'children'
> {
  readonly icon: React.ReactNode
  /** Visible text under the icon; also the item's accessible name. */
  readonly label: React.ReactNode
  /** The current page: `aria-current="page"` and the accent icon pill. */
  readonly isActive?: boolean
}

/**
 * Without `asChild` the item is an `<a>` that renders only `icon` and `label`, so `children` are
 * rejected. With it, the single child is the consumer's element (a framework Link, or a `<button>`
 * for a non-route action): item classes and `aria-current` merge onto it, the icon and label
 * render inside it, and the child owns navigation.
 */
export type BottomNavItemProps = BottomNavItemBaseProps &
  (
    | { readonly asChild: true; readonly children: React.ReactNode }
    | { readonly asChild?: false; readonly children?: never }
  )

/** One tab: icon over label, at least 44px tall, filling its share of the bar. */
export const BottomNavItem = React.forwardRef<HTMLElement, BottomNavItemProps>(
  ({ icon, label, isActive = false, asChild = false, className, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'a'
    return (
      <Comp
        ref={ref as React.Ref<HTMLAnchorElement>}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'group flex min-h-11 min-w-[44px] flex-1 flex-col items-center justify-center gap-1 px-1 text-xs font-medium motion-safe:transition-colors',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
          className,
        )}
        {...props}
      >
        {asChild ? <Slottable>{children}</Slottable> : null}
        <span
          aria-hidden="true"
          className={cn(
            'flex h-8 w-14 max-w-full shrink-0 items-center justify-center rounded-full motion-safe:transition-colors [&_svg]:size-5',
            isActive ? `bg-accent text-accent-foreground ${FORCED_FILL}` : 'group-hover:bg-muted',
          )}
        >
          {icon}
        </span>
        <span className="max-w-full truncate leading-4">{label}</span>
      </Comp>
    )
  },
)
BottomNavItem.displayName = 'BottomNavItem'
