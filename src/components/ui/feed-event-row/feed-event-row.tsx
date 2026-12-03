import * as React from 'react'
import { ListRow, type ListRowProps } from '@/components/ui/list-row'
import { cn } from '@/lib/utils'
import { useRelativeAge, useSpokenTime } from './relative-age'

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

/*
 * The visible compact age ticks, so it is aria-hidden: inside a `role="log"` a changing text
 * node would be re-announced every second. Screen readers get the fixed local time instead.
 */
function RelativeTime({ ms }: { readonly ms: number }) {
  const age = useRelativeAge(ms)
  const spoken = useSpokenTime(ms)
  return (
    <time dateTime={new Date(ms).toISOString()} data-slot="feed-event-row-age">
      {age && <span aria-hidden="true">{age}</span>}
      {spoken && <span className="sr-only">{spoken}</span>}
    </time>
  )
}

/**
 * One discrete event in a feed: kind `icon`, `name`, `detail` and a relative age from
 * `timestamp` that refreshes every second, with the fixed local time (`at 2:03 PM`) as its
 * screen-reader text. Both are filled in on the client only, so a server render is stable.
 * Built on `ListRow`: `ref`, `className`, `size`, `action`, `asChild` and other props behave
 * as they do there.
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
