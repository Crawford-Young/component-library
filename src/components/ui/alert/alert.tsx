import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const alertVariants = cva('relative w-full border-l-[3px] rounded-r-lg p-4', {
  variants: {
    variant: {
      default: 'bg-surface border-border text-foreground',
      // Tone variants: the title takes the tone-text colour, any nested description (<p>)
      // is lifted from muted to foreground (muted-foreground drops under 4.5:1 on light /10
      // tints, #153 / #231), and inline links / link buttons inside use the tone-text colour
      // with underline so they clear AA and WCAG 1.4.1 without clobbering <Button asChild><a>.
      success:
        'bg-success/10 border-success text-success-text [&_p]:text-foreground [&_a:not([class*=bg-])]:text-success-text dark:[&_a:not([class*=bg-])]:text-success-text [&_a:not([class*=bg-])]:underline [&_a:not([class*=bg-])]:underline-offset-4 [&_button.underline-offset-4]:text-success-text dark:[&_button.underline-offset-4]:text-success-text [&_button.underline-offset-4]:underline',
      warning:
        'bg-warning/10 border-warning text-warning-text [&_p]:text-foreground [&_a:not([class*=bg-])]:text-warning-text dark:[&_a:not([class*=bg-])]:text-warning-text [&_a:not([class*=bg-])]:underline [&_a:not([class*=bg-])]:underline-offset-4 [&_button.underline-offset-4]:text-warning-text dark:[&_button.underline-offset-4]:text-warning-text [&_button.underline-offset-4]:underline',
      destructive:
        'bg-destructive/10 border-destructive text-destructive-text [&_p]:text-foreground [&_a:not([class*=bg-])]:text-destructive-text dark:[&_a:not([class*=bg-])]:text-destructive-text [&_a:not([class*=bg-])]:underline [&_a:not([class*=bg-])]:underline-offset-4 [&_button.underline-offset-4]:text-destructive-text dark:[&_button.underline-offset-4]:text-destructive-text [&_button.underline-offset-4]:underline',
      info: 'bg-info/10 border-info text-info-text [&_p]:text-foreground [&_a:not([class*=bg-])]:text-info-text dark:[&_a:not([class*=bg-])]:text-info-text [&_a:not([class*=bg-])]:underline [&_a:not([class*=bg-])]:underline-offset-4 [&_button.underline-offset-4]:text-info-text dark:[&_button.underline-offset-4]:text-info-text [&_button.underline-offset-4]:underline',
    },
  },
  defaultVariants: { variant: 'default' },
})

export type AlertProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant, ...props }, ref) => (
    <div ref={ref} role="alert" className={cn(alertVariants({ variant }), className)} {...props} />
  ),
)
Alert.displayName = 'Alert'

export const AlertTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, children, ...props }, ref) => (
  <h5
    ref={ref}
    className={cn('mb-1 text-sm font-semibold leading-none tracking-tight', className)}
    {...props}
  >
    {children}
  </h5>
))
AlertTitle.displayName = 'AlertTitle'

export const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
))
AlertDescription.displayName = 'AlertDescription'
