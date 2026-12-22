import * as React from 'react'
import { hasSlot } from '@/lib/has-slot'
import { cn } from '@/lib/utils'

export interface EmptyLayoutProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly message: React.ReactNode
  readonly description?: React.ReactNode
  readonly icon?: React.ReactNode
  readonly iconClassName: string
}

/**
 * The centred column `EmptyState` and `EmptyPanel` share: icon, message, description, then
 * `children` (the action). Internal: not exported from the folder's barrel.
 */
export const EmptyLayout = React.forwardRef<HTMLDivElement, EmptyLayoutProps>(
  ({ message, description, icon, iconClassName, className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex flex-col items-center justify-center text-center', className)}
      {...props}
    >
      {hasSlot(icon) && (
        <div
          className={cn('flex items-center justify-center text-muted-foreground', iconClassName)}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{message}</p>
        {hasSlot(description) && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  ),
)
EmptyLayout.displayName = 'EmptyLayout'
