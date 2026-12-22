import * as React from 'react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { EmptyLayout } from './empty-layout'

export interface EmptyStateProps {
  readonly message: string
  readonly icon?: React.ReactNode
  readonly ctaLabel?: string
  readonly onCtaClick?: () => void
  readonly renderCta?: () => React.ReactNode
  readonly className?: string
}

export function EmptyState({
  message,
  icon,
  ctaLabel,
  onCtaClick,
  renderCta,
  className,
}: EmptyStateProps): React.JSX.Element {
  return (
    <EmptyLayout
      message={message}
      icon={icon}
      iconClassName="h-16 w-16 rounded-full border border-dashed border-border text-muted-foreground/50 [&>svg]:size-6"
      className={cn('gap-4 py-16', className)}
    >
      {renderCta !== undefined
        ? renderCta()
        : ctaLabel !== undefined &&
          onCtaClick !== undefined && (
            <button
              type="button"
              onClick={onCtaClick}
              className={`rounded-lg bg-accent px-5 py-2 text-sm font-semibold text-accent-foreground transition-all motion-reduce:transition-none hover:bg-accent-hover active:scale-[0.98] ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`}
            >
              {ctaLabel}
            </button>
          )}
    </EmptyLayout>
  )
}
