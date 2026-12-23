import * as React from 'react'
import { Toaster as SonnerToaster, toast } from 'sonner'
import { cn } from '@/lib/utils'

type ToasterProps = React.ComponentProps<typeof SonnerToaster>

// Sonner's own rules tie or beat one-class utilities, and its light/dark pick
// follows the system setting, not the app's `.dark` class. So the card colours
// go in through Sonner's variables (inline, which outranks its theme rules and
// leaves `richColors` alone); the parts without a variable need `!`.
const TOAST_COLORS = {
  '--normal-bg': 'rgb(var(--surface))',
  '--normal-text': 'rgb(var(--foreground))',
  '--normal-border': 'rgb(var(--border))',
} as React.CSSProperties

const BUTTON_FOCUS =
  'focus-visible:outline-2! focus-visible:outline-solid! focus-visible:outline-offset-2! focus-visible:outline-ring! focus-visible:shadow-none!'

const Toaster = ({
  theme = 'system',
  position = 'bottom-right',
  className,
  style,
  ...props
}: ToasterProps) => (
  <SonnerToaster
    theme={theme}
    position={position}
    className={cn('toaster group', className)}
    style={{ ...TOAST_COLORS, ...style }}
    toastOptions={{
      classNames: {
        toast: 'group toast group-[.toaster]:shadow-lg',
        description: '[[data-sonner-toast]:not([data-rich-colors=true])_&]:text-muted-foreground!',
        actionButton: `bg-primary! text-primary-foreground! ${BUTTON_FOCUS}`,
        cancelButton: `bg-muted! text-muted-foreground! ${BUTTON_FOCUS}`,
        closeButton: `hover:bg-muted! hover:text-foreground! hover:border-border! ${BUTTON_FOCUS}`,
      },
    }}
    {...props}
  />
)
Toaster.displayName = 'Toaster'

export { Toaster, toast }
