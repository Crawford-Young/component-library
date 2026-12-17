import * as React from 'react'
import { cn } from '@/lib/utils'

export type StickyActionBarProps = React.HTMLAttributes<HTMLDivElement>

/**
 * A bottom action area (Save / Cancel, Start) that sticks to the bottom of its scroll container
 * and pads itself past the device safe area (home indicator). Children are the consumer's
 * buttons, laid out as a right-aligned row. Place it as the last child of the scrolling form or
 * page. The page needs `viewport-fit=cover` for `env(safe-area-inset-bottom)` to be non-zero (Next:
 * `export const viewport = { viewportFit: 'cover' }`).
 *
 * Actions that do not fit on one row wrap onto the next, so the bar grows taller.
 *
 * Focus Not Obscured (WCAG 2.4.11): the bar covers the last rows of the scroller, so a focused
 * field can land behind it. Put `scroll-padding-bottom` on the scroll container (or on `html` when
 * the window scrolls) set to the bar's rendered height plus the bottom inset, or the browser
 * scrolls a field only to the bar's top edge short of it. With default buttons the bar is 65px:
 * `scroll-pb-[calc(4.25rem+env(safe-area-inset-bottom))]`. With `size="touch"` buttons it is 121px:
 * `scroll-pb-[calc(7.75rem+env(safe-area-inset-bottom))]`. A wrapped row is taller than either, so
 * measure it.
 *
 * With content shorter than the viewport, pin it with a `min-h-dvh flex flex-col` parent and
 * `mt-auto` on the bar. An `overflow-hidden` ancestor, or a parent no taller than the bar, stops it
 * sticking. `ChatFab` (fixed, `z-30`) sits above the bar's `z-10`: offset the fab (#251) to keep it
 * clear of the bar.
 */
export const StickyActionBar = React.forwardRef<HTMLDivElement, StickyActionBarProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
        className,
      )}
      {...props}
    />
  ),
)
StickyActionBar.displayName = 'StickyActionBar'
