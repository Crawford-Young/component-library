import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ListRowProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Leading status, e.g. a `StatusDot`. `null` / `undefined` / `false` render nothing. */
  readonly leading?: React.ReactNode
  /** Trailing meta text (age, count). Part of the main hit area's accessible name. */
  readonly meta?: React.ReactNode
  /** Trailing action, e.g. a `size="xs"` `Button`. Rendered as a sibling of the main hit area. */
  readonly action?: React.ReactNode
  /**
   * Make the single child element (a `<button>` or `<a>`) the main hit area. The child keeps
   * its own `ref`, `className` and props; its children become the label.
   */
  readonly asChild?: boolean
}

const mainLayout =
  'flex min-w-0 flex-1 items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-foreground'

const mainInteractive =
  'transition-colors hover:bg-surface-raised [&:hover_[data-slot=list-row-meta]]:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function hasSlot(node: React.ReactNode): boolean {
  return node !== undefined && node !== null && node !== false
}

/**
 * One row of a compact list (e.g. inside a `PopoverContent`): leading status, label, trailing
 * meta and a trailing action. `ref`, `className` and other props go on the root row element, so
 * a row background (hover, selected) spans the action too. Interactive rows: pass a button or
 * link via `asChild`; the default div main is not focusable. The main hit area and `action` are
 * siblings, so interactive elements never nest. Selected/current state: set `aria-current` on
 * the interactive main (the `asChild` button/link, where screen readers announce it) and style
 * the row with a `has-[[aria-current=true]]:` class. Wrap rows in `ul`/`li` for list semantics.
 */
export const ListRow = React.forwardRef<HTMLDivElement, ListRowProps>(
  ({ leading, meta, action, asChild = false, className, children, ...props }, ref) => {
    const child = asChild
      ? (React.Children.only(children) as React.ReactElement<{
          readonly children?: React.ReactNode
          readonly className?: string
        }>)
      : null
    const body = (
      <>
        {hasSlot(leading) && (
          <span data-slot="list-row-leading" className="flex shrink-0 items-center">
            {leading}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{child ? child.props.children : children}</span>
        {hasSlot(meta) && (
          <span
            data-slot="list-row-meta"
            className="shrink-0 text-xs tabular-nums text-muted-foreground"
          >
            {meta}
          </span>
        )}
      </>
    )
    return (
      <div
        ref={ref}
        data-slot="list-row"
        className={cn('flex items-center gap-1 rounded', className)}
        {...props}
      >
        {child ? (
          React.cloneElement(
            child,
            {
              'data-slot': 'list-row-main',
              className: cn(mainLayout, mainInteractive, child.props.className),
            } as React.HTMLAttributes<HTMLElement>,
            body,
          )
        ) : (
          <div data-slot="list-row-main" className={mainLayout}>
            {body}
          </div>
        )}
        {hasSlot(action) && (
          <span data-slot="list-row-action" className="flex shrink-0 items-center">
            {action}
          </span>
        )}
      </div>
    )
  },
)
ListRow.displayName = 'ListRow'
