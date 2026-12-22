import * as React from 'react'
import { cn } from '@/lib/utils'
import { EmptyLayout } from './empty-layout'

export type EmptyPanelSize = 'compact' | 'panel'

export interface EmptyPanelProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  readonly message: React.ReactNode
  /** Secondary line under the message. */
  readonly description?: React.ReactNode
  /** Decorative icon above the message: 24px in a `panel`, 20px when `compact`. */
  readonly icon?: React.ReactNode
  /** The way out of the empty state, usually a library `Button`. */
  readonly action?: React.ReactNode
  /** `panel` (default) stands in for a page section; `compact` fits a card or sidebar slot. */
  readonly size?: EmptyPanelSize
}

const SIZES: Record<EmptyPanelSize, { readonly root: string; readonly icon: string }> = {
  compact: { root: 'gap-3 px-4 py-6', icon: 'size-5' },
  panel: { root: 'gap-4 px-6 py-12', icon: 'size-6' },
}

/**
 * An empty state in a bordered surface panel, for a list, chart or card slot with nothing in it.
 * `EmptyState` is the unframed version for a whole page.
 */
export const EmptyPanel = React.forwardRef<HTMLDivElement, EmptyPanelProps>(
  ({ action, size = 'panel', className, ...props }, ref) => (
    <EmptyLayout
      ref={ref}
      className={cn(
        'rounded-xl border border-border bg-surface [--panel-surface:var(--surface)]',
        SIZES[size].root,
        className,
      )}
      iconClassName={cn(SIZES[size].icon, '[&>svg]:size-full')}
      {...props}
    >
      {action}
    </EmptyLayout>
  ),
)
EmptyPanel.displayName = 'EmptyPanel'
