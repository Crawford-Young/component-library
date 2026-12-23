import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface NativeSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** Classes for the box around the select and its chevron, e.g. how it shrinks in a flex row. */
  readonly wrapperClassName?: string
}

/**
 * Internal: a native `<select>` that looks the same in every engine. WebKit can paint its own
 * themed control over the background and padding, which left light text on a light box in dark
 * mode, so the native look is off and the chevron is ours.
 */
export const NativeSelect = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, wrapperClassName, ...props }, ref) => (
    <span className={cn('relative inline-flex', wrapperClassName)}>
      <select
        ref={ref}
        className={cn(
          'min-w-0 max-w-full appearance-none rounded border bg-background text-foreground',
          className,
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-1 top-1/2 size-3 -translate-y-1/2 text-foreground"
      />
    </span>
  ),
)
NativeSelect.displayName = 'NativeSelect'
