import * as React from 'react'
import { cn } from '@/lib/utils'

export interface FilterChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly label: string
  readonly isSelected: boolean
}

export const FilterChip = React.forwardRef<HTMLButtonElement, FilterChipProps>(
  ({ label, isSelected, className, ...props }, ref) => (
    <button
      type="button"
      {...props}
      ref={ref}
      aria-pressed={isSelected}
      className={cn(
        'rounded-full px-3 py-1 text-xs font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        'disabled:pointer-events-none disabled:opacity-50',
        isSelected
          ? 'bg-accent text-accent-foreground'
          : 'border border-border bg-transparent text-muted-foreground hover:bg-item-hover hover:text-foreground',
        className,
      )}
    >
      {label}
    </button>
  ),
)
FilterChip.displayName = 'FilterChip'
