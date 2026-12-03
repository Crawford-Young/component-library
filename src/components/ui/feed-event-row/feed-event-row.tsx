import * as React from 'react'
import { ListRow, type ListRowProps } from '@/components/ui/list-row'
import { cn } from '@/lib/utils'
import { useRelativeAge } from './relative-age'

export interface FeedEventRowProps extends Omit<ListRowProps, 'leading' | 'meta' | 'children'> {
  /** Kind icon (follow, sub, raid…). Mark it `aria-hidden` when `name`/`detail` already say it. */
  readonly icon?: React.ReactNode
  /** Who or what the event is about, e.g. the viewer's display name. */
  readonly name: React.ReactNode
  /** What happened, e.g. `subscribed (Tier 1)`. */
  readonly detail?: React.ReactNode
  /** When it happened: a `Date` or an ISO 8601 string. Shown as a relative age in `<time>`. */
  readonly timestamp: Date | string
  /** With `asChild`: the single `<button>`/`<a>` that becomes the hit area; its children are replaced. */
  readonly children?: React.ReactElement
}

function RelativeTime({ ms }: { readonly ms: number }) {
  const age = useRelativeAge(ms)
  return (
    <time dateTime={new Date(ms).toISOString()} data-slot="feed-event-row-age">
      {age && (
        <>
          <span aria-hidden="true">{age.short}</span>
          <span className="sr-only">{age.long}</span>
        </>
      )}
    </time>
  )
}

/**
 * One discrete event in a feed: kind `icon`, `name`, `detail` and a relative age from
 * `timestamp` that refreshes every second. The age is filled in on the client only, so a
 * server render is stable. Built on `ListRow`: `ref`, `className`, `size`, `action`, `asChild`
 * and other props behave as they do there.
 */
export const FeedEventRow = React.forwardRef<HTMLDivElement, FeedEventRowProps>(
  ({ icon, name, detail, timestamp, asChild = false, className, children, ...props }, ref) => {
    const ms = typeof timestamp === 'string' ? Date.parse(timestamp) : timestamp.getTime()
    const label = (
      <>
        <span data-slot="feed-event-row-name" className="font-semibold">
          {name}
        </span>
        {detail != null && (
          <>
            {' '}
            <span data-slot="feed-event-row-detail">{detail}</span>
          </>
        )}
      </>
    )
    return (
      <ListRow
        ref={ref}
        leading={icon}
        meta={Number.isNaN(ms) ? null : <RelativeTime ms={ms} />}
        asChild={asChild}
        className={cn('relative', className)}
        {...props}
      >
        {asChild ? React.cloneElement(React.Children.only(children)!, undefined, label) : label}
      </ListRow>
    )
  },
)
FeedEventRow.displayName = 'FeedEventRow'
