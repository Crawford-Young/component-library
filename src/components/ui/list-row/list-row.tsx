import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'

export interface ListRowProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Leading status, e.g. a `StatusDot`. */
  readonly leading?: React.ReactNode
  /** Trailing meta text (age, count). Part of the main hit area's accessible name. */
  readonly meta?: React.ReactNode
  /** Trailing action, e.g. a `size="xs"` `Button`. Rendered as a sibling of the main hit area. */
  readonly action?: React.ReactNode
  /**
   * Render the main hit area as the single child element (a `<button>` or `<a>`); the child's
   * own children become the label. `ref`, `className` and the other props land on it.
   */
  readonly asChild?: boolean
}

const mainClasses =
  'flex min-w-0 flex-1 items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&:is(a,button):hover]:bg-surface-raised'

/**
 * One row of a compact list (e.g. inside a `PopoverContent`): leading status, label, trailing
 * meta and a trailing action. The main hit area (`asChild` → button/link) and the `action` are
 * siblings, so interactive elements never nest. Wrap rows in `ul`/`li` for list semantics.
 */
export const ListRow = React.forwardRef<HTMLDivElement, ListRowProps>(
  ({ leading, meta, action, asChild = false, className, children, ...props }, ref) => {
    const child = asChild
      ? (React.Children.only(children) as React.ReactElement<{ children?: React.ReactNode }>)
      : null
    const body = (
      <>
        {leading !== undefined && (
          <span data-slot="list-row-leading" className="flex shrink-0 items-center">
            {leading}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{child ? child.props.children : children}</span>
        {meta !== undefined && (
          <span
            data-slot="list-row-meta"
            className="shrink-0 text-xs tabular-nums text-muted-foreground"
          >
            {meta}
          </span>
        )}
      </>
    )
    const mainProps = {
      ref,
      'data-slot': 'list-row-main',
      className: cn(mainClasses, className),
      ...props,
    }
    return (
      <div data-slot="list-row" className="flex items-center gap-1">
        {child ? (
          <Slot {...mainProps}>{React.cloneElement(child, undefined, body)}</Slot>
        ) : (
          <div {...mainProps}>{body}</div>
        )}
        {action !== undefined && (
          <span data-slot="list-row-action" className="flex shrink-0 items-center">
            {action}
          </span>
        )}
      </div>
    )
  },
)
ListRow.displayName = 'ListRow'
