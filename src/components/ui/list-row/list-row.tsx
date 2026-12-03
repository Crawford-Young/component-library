import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const listRowMainVariants = cva(
  'flex min-w-0 flex-1 items-center rounded text-left text-foreground',
  {
    variants: {
      size: {
        default: 'gap-2 px-2 py-1.5 text-sm',
        touch: 'min-h-24 gap-3 px-4 py-3 text-lg',
      },
    },
    defaultVariants: { size: 'default' },
  },
)

const listRowLeadingVariants = cva('flex shrink-0 items-center', {
  variants: { size: { default: '', touch: '[&_svg]:size-8 [&_svg]:shrink-0' } },
  defaultVariants: { size: 'default' },
})

const listRowMetaVariants = cva('shrink-0 tabular-nums text-muted-foreground', {
  variants: { size: { default: 'text-xs', touch: 'text-base' } },
  defaultVariants: { size: 'default' },
})

export type ListRowSize = NonNullable<VariantProps<typeof listRowMainVariants>['size']>

export interface ListRowProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof listRowMainVariants> {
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
  /** `touch` gives the main hit area a 96px minimum height, larger type and 32px leading icons. */
  readonly size?: ListRowSize | null
}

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
  ({ leading, meta, action, asChild = false, size, className, children, ...props }, ref) => {
    const resolvedSize: ListRowSize = size ?? 'default'
    const sized = { size: resolvedSize }
    const child = asChild
      ? (React.Children.only(children) as React.ReactElement<{
          readonly children?: React.ReactNode
          readonly className?: string
        }>)
      : null
    const body = (
      <>
        {hasSlot(leading) && (
          <span data-slot="list-row-leading" className={listRowLeadingVariants(sized)}>
            {leading}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{child ? child.props.children : children}</span>
        {hasSlot(meta) && (
          <span data-slot="list-row-meta" className={listRowMetaVariants(sized)}>
            {meta}
          </span>
        )}
      </>
    )
    return (
      <div
        ref={ref}
        data-slot="list-row"
        data-size={resolvedSize}
        className={cn('flex items-center gap-1 rounded', className)}
        {...props}
      >
        {child ? (
          React.cloneElement(
            child,
            {
              'data-slot': 'list-row-main',
              className: cn(listRowMainVariants(sized), mainInteractive, child.props.className),
            } as React.HTMLAttributes<HTMLElement>,
            body,
          )
        ) : (
          <div data-slot="list-row-main" className={listRowMainVariants(sized)}>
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
