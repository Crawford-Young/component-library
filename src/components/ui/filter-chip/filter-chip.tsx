import * as React from 'react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_FILL } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

export interface FilterChipProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  readonly label: string
  readonly isSelected: boolean
}

export const FilterChip = React.forwardRef<HTMLButtonElement, FilterChipProps>(
  ({ label, isSelected, className, ...props }, ref) => (
    <button
      {...props}
      ref={ref}
      type="button"
      aria-pressed={isSelected}
      className={cn(
        'rounded-full px-3 py-1 text-xs font-medium transition-colors',
        `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`,
        'disabled:pointer-events-none disabled:opacity-50',
        isSelected
          ? `bg-accent text-accent-foreground ${FORCED_FILL}`
          : 'border border-border bg-transparent text-muted-foreground hover:bg-item-hover hover:text-foreground',
        className,
      )}
    >
      {label}
    </button>
  ),
)
FilterChip.displayName = 'FilterChip'
