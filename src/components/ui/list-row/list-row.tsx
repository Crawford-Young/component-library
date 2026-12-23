import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { hasSlot } from '@/lib/has-slot'
import { cn } from '@/lib/utils'

const listRowMainVariants = cva(
  'flex min-w-0 flex-1 items-center rounded text-left text-foreground',
  {
    variants: {
      size: {
        default: 'gap-2 px-2 py-1.5 text-sm',
        touch: 'min-h-24 gap-3 px-4 py-3 text-lg',
        settings: 'min-h-12 gap-3 px-4 py-2 text-sm',
      },
    },
    defaultVariants: { size: 'default' },
  },
)

const listRowLeadingVariants = cva('flex shrink-0 items-center', {
  variants: { size: { default: '', touch: '[&_svg]:size-6 [&_svg]:shrink-0', settings: '' } },
  defaultVariants: { size: 'default' },
})

const listRowMetaVariants = cva('shrink-0 tabular-nums text-muted-foreground', {
  variants: { size: { default: 'text-xs', touch: 'text-base', settings: 'text-xs' } },
  defaultVariants: { size: 'default' },
})

const listRowDescriptionVariants = cva('block truncate text-muted-foreground', {
  variants: { size: { default: 'text-xs', touch: 'text-base', settings: 'text-xs' } },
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
   * Help line under the label (`null` / `undefined` / `false` render nothing). With `asChild` it
   * is wired to the interactive main via `aria-describedby`. For a static row whose `action` is a
   * control (e.g. a `Switch`), name that control with `aria-labelledby` pointing at an `id` you
   * put on the label.
   */
  readonly description?: React.ReactNode
  /** `id` for the description element (default: generated), so an `action` control can point `aria-describedby` at it. */
  readonly descriptionId?: string
  /**
   * Make the single child element (a `<button>` or `<a>`) the main hit area. The child keeps
   * its own `ref`, `className` and props; its children become the label.
   */
  readonly asChild?: boolean
  /**
   * `touch` gives the main hit area a 96px minimum height, larger type and 24px leading icons.
   * `settings` gives it a 48px minimum height and the row a hairline `border-b` divider, dropped
   * on the last row (the last child of its parent, or the last `li` when rows are wrapped in one).
   */
  readonly size?: ListRowSize | null
}

// Forced colours drop the consumer's `has-[[aria-current=true]]:` row background: a line inside the
// row's edge marks it instead, apart from the main's focus outline outside its own.
const forcedColorsCurrent =
  'forced-colors:has-[>[aria-current]:not([aria-current=false])]:outline-2 forced-colors:has-[>[aria-current]:not([aria-current=false])]:-outline-offset-2 forced-colors:has-[>[aria-current]:not([aria-current=false])]:outline-[color:Highlight]'

const mainInteractive = `transition-colors hover:bg-surface-raised ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`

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
  (
    {
      leading,
      meta,
      action,
      description,
      descriptionId: descriptionIdProp,
      asChild = false,
      size,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const generatedId = React.useId()
    const descriptionId = descriptionIdProp ?? generatedId
    const hasDescription = hasSlot(description)
    const resolvedSize: ListRowSize = size ?? 'default'
    const sized = { size: resolvedSize }
    const child = asChild
      ? (React.Children.only(children) as React.ReactElement<{
          readonly children?: React.ReactNode
          readonly className?: string
          readonly 'aria-describedby'?: string
        }>)
      : null
    const body = (
      <>
        {hasSlot(leading) && (
          <span data-slot="list-row-leading" className={listRowLeadingVariants(sized)}>
            {leading}
          </span>
        )}
        {hasDescription ? (
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">{child ? child.props.children : children}</span>
            <span
              id={descriptionId}
              data-slot="list-row-description"
              className={listRowDescriptionVariants(sized)}
            >
              {description}
            </span>
          </span>
        ) : (
          <span className="min-w-0 flex-1 truncate">{child ? child.props.children : children}</span>
        )}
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
        className={cn(
          'flex items-center gap-1 rounded',
          forcedColorsCurrent,
          resolvedSize === 'settings' &&
            'border-b border-border [:not(li)>&:last-child]:border-b-0 [li:last-child>&]:border-b-0',
          className,
        )}
        {...props}
      >
        {child ? (
          React.cloneElement(
            child,
            {
              'data-slot': 'list-row-main',
              ...(hasDescription && {
                'aria-describedby': cn(child.props['aria-describedby'], descriptionId),
              }),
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
