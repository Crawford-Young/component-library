import * as React from 'react'
import { cn } from '@/lib/utils'

export type CardSize = 'default' | 'compact'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** `compact` uses p-4 instead of p-6 on the header, content and footer. */
  readonly size?: CardSize
}

const CardSizeContext = React.createContext<CardSize>('default')

const PADDING: Record<CardSize, { readonly header: string; readonly rest: string }> = {
  default: { header: 'p-6', rest: 'p-6 pt-0' },
  compact: { header: 'p-4', rest: 'p-4 pt-0' },
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, size = 'default', ...props }, ref) => (
    <CardSizeContext.Provider value={size}>
      <div
        ref={ref}
        className={cn(
          'rounded-xl border border-border bg-card text-card-foreground shadow [--panel-surface:var(--surface)]',
          className,
        )}
        {...props}
      />
    </CardSizeContext.Provider>
  ),
)
Card.displayName = 'Card'

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const size = React.useContext(CardSizeContext)
    return (
      <div
        ref={ref}
        className={cn('flex flex-col space-y-1.5', PADDING[size].header, className)}
        {...props}
      />
    )
  },
)
CardHeader.displayName = 'CardHeader'

export const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, children, ...props }, ref) => (
  <h3 ref={ref} className={cn('font-semibold leading-none tracking-tight', className)} {...props}>
    {children}
  </h3>
))
CardTitle.displayName = 'CardTitle'

export const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
))
CardDescription.displayName = 'CardDescription'

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const size = React.useContext(CardSizeContext)
    return <div ref={ref} className={cn(PADDING[size].rest, className)} {...props} />
  },
)
CardContent.displayName = 'CardContent'

export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const size = React.useContext(CardSizeContext)
    return (
      <div
        ref={ref}
        className={cn('flex items-center', PADDING[size].rest, className)}
        {...props}
      />
    )
  },
)
CardFooter.displayName = 'CardFooter'
