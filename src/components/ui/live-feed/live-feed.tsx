import * as React from 'react'
import { ArrowDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useIsomorphicLayoutEffect } from '@/lib/use-isomorphic-layout-effect'
import { usePrefersReducedMotion } from '@/lib/use-prefers-reduced-motion'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

/** How far (px) above the end the log still counts as "at the end". */
const END_THRESHOLD_PX = 24
/** Gap (px) still read as exactly the end: scroll positions can be fractional. */
const END_SLACK_PX = 1

export type LiveFeedSize = 'default' | 'touch'

export interface LiveFeedProps extends React.HTMLAttributes<HTMLDivElement> {
  /** The pill shown after the viewer scrolls up. Defaults to "Back to live". */
  readonly backToLiveLabel?: React.ReactNode
  /** `touch` makes the pill a 96px target (`Button size="touch"`). */
  readonly size?: LiveFeedSize
  /** Scrolling back down to within this many px of the end resumes following. */
  readonly threshold?: number
  /** Called when the feed stops (`false`) or resumes (`true`) following new items. */
  readonly onFollowChange?: (following: boolean) => void
  /**
   * Props for the scrolling `role="log"` element (padding via `className`, `id`, handlers).
   * `className` is merged and `onScroll` runs alongside the follow tracking; `aria-*` may be
   * overridden, `role` may not.
   */
  readonly viewportProps?: React.HTMLAttributes<HTMLDivElement>
}

export interface ScrollMetrics {
  readonly scrollTop: number
  readonly scrollHeight: number
  readonly clientHeight: number
}

/** True at the end, within `threshold` px of it, or when there is nothing to scroll. */
export function isScrolledToEnd(metrics: ScrollMetrics, threshold: number): boolean {
  const maxScrollTop = metrics.scrollHeight - metrics.clientHeight
  if (maxScrollTop <= 0) return true
  return maxScrollTop - metrics.scrollTop <= threshold
}

/**
 * A scrolling log of live items, newest at the bottom. While the viewer is at the end it
 * follows new items, jumping to each; once they scroll up, however little, it stops and shows a "Back to live"
 * pill that scrolls back to the end (smoothly, or instantly under `prefers-reduced-motion`)
 * and resumes. New items are announced politely (`role="log"`, `aria-relevant="additions"`:
 * changes inside an item, such as a ticking age, are not re-announced). `ref`, `className`
 * and other props go on the frame (size it there); `aria-label` / `aria-labelledby` name the
 * log; `viewportProps` go on the log itself. Short content sits at the bottom, like a chat.
 */
export const LiveFeed = React.forwardRef<HTMLDivElement, LiveFeedProps>(
  (
    {
      backToLiveLabel = 'Back to live',
      size = 'default',
      threshold = END_THRESHOLD_PX,
      onFollowChange,
      viewportProps = {},
      className,
      children,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledBy,
      ...props
    },
    ref,
  ) => {
    const {
      className: viewportClassName,
      onScroll: onViewportScroll,
      ...viewportRest
    } = viewportProps
    const viewportRef = React.useRef<HTMLDivElement>(null)
    const contentRef = React.useRef<HTMLDivElement>(null)
    const [following, setFollowing] = React.useState(true)
    const followingRef = React.useRef(true)
    const lastScrollTop = React.useRef(0)
    const backToLiveBehavior: ScrollBehavior = usePrefersReducedMotion() ? 'instant' : 'smooth'

    const updateFollowing = (next: boolean): void => {
      if (followingRef.current === next) return
      followingRef.current = next
      setFollowing(next)
      onFollowChange?.(next)
    }

    /*
     * Following always jumps instantly. Chrome drops a wheel scroll-up that lands while a
     * smooth scroll is still animating, so a busy feed following smoothly would sometimes
     * ignore the viewer trying to scroll away (#191 live check).
     */
    const scrollToEnd = React.useCallback((behavior: ScrollBehavior): void => {
      const el = viewportRef.current!
      el.scrollTo({ top: el.scrollHeight, behavior })
      // Our own jump to a shorter end must not later read as the viewer scrolling up.
      lastScrollTop.current = el.scrollTop
    }, [])

    useIsomorphicLayoutEffect(() => {
      if (followingRef.current) scrollToEnd('instant')
    }, [children, scrollToEnd])

    React.useEffect(() => {
      if (typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(() => {
        if (followingRef.current) scrollToEnd('instant')
      })
      observer.observe(viewportRef.current!)
      observer.observe(contentRef.current!)
      return () => observer.disconnect()
    }, [scrollToEnd])

    const handleScroll = (event: React.UIEvent<HTMLDivElement>): void => {
      onViewportScroll?.(event)
      const el = viewportRef.current!
      const top = el.scrollTop
      // Direction, not distance, decides short of the end: the first frames of an animated wheel
      // or a slow drag are only a few px up, and the next jump would cancel the gesture. The
      // smooth Back-to-live scroll passes through not-yet-at-the-end positions on its way down.
      // At the very end an upward move is shrinking content, not the viewer.
      if (isScrolledToEnd(el, END_SLACK_PX)) updateFollowing(true)
      else if (top < lastScrollTop.current) updateFollowing(false)
      else if (top > lastScrollTop.current && isScrolledToEnd(el, threshold)) updateFollowing(true)
      lastScrollTop.current = top
    }

    const handleBackToLive = (): void => {
      updateFollowing(true)
      scrollToEnd(backToLiveBehavior)
      viewportRef.current!.focus({ preventScroll: true })
    }

    return (
      <div
        ref={ref}
        data-slot="live-feed"
        data-following={following}
        className={cn('relative flex min-h-0 flex-col', className)}
        {...props}
      >
        <div
          aria-live="polite"
          aria-relevant="additions"
          aria-label={ariaLabelledBy ? ariaLabel : (ariaLabel ?? 'Live feed')}
          aria-labelledby={ariaLabelledBy}
          // A scroll container must be keyboard reachable (WCAG 2.1.1, axe
          // scrollable-region-focusable), and "Back to live" returns focus here.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          {...viewportRest}
          ref={viewportRef}
          role="log"
          data-slot="live-feed-viewport"
          onScroll={handleScroll}
          className={cn(
            `relative flex min-h-0 flex-1 flex-col overflow-y-auto rounded ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring`,
            // While following, scroll anchoring would shift the log as old items are trimmed
            // and read as an upward scroll; while reading history it keeps the viewer's place.
            following && '[overflow-anchor:none]',
            viewportClassName,
          )}
        >
          <div ref={contentRef} data-slot="live-feed-content" className="mt-auto">
            {children}
          </div>
        </div>
        {!following && (
          <Button
            type="button"
            variant="secondary"
            size={size === 'touch' ? 'touch' : 'sm'}
            data-slot="live-feed-back-to-live"
            className={cn(
              'absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-border shadow-md',
              // `touch` already sizes its icon to 24px.
              size === 'default' && '[&_svg]:size-4',
            )}
            onClick={handleBackToLive}
          >
            <ArrowDown aria-hidden="true" />
            {backToLiveLabel}
          </Button>
        )}
      </div>
    )
  },
)
LiveFeed.displayName = 'LiveFeed'
