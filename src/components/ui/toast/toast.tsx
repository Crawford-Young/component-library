import * as React from 'react'
import { Toaster as SonnerToaster, toast } from 'sonner'
import { cn } from '@/lib/utils'

type ToasterProps = React.ComponentProps<typeof SonnerToaster>

// `cy-toaster` is what src/styles/toast.css hangs the token colours on. They live there, not in
// classes here, because Sonner's own rules are unlayered and beat any plain utility.
const Toaster = ({
  theme = 'system',
  position = 'bottom-right',
  className,
  ...props
}: ToasterProps) => (
  <SonnerToaster
    theme={theme}
    position={position}
    className={cn('cy-toaster toaster group', className)}
    toastOptions={{
      classNames: {
        toast:
          'group toast group-[.toaster]:bg-surface group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg',
        description: 'group-[.toast]:text-muted-foreground',
        actionButton: 'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground',
        cancelButton: 'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground',
      },
    }}
    {...props}
  />
)
Toaster.displayName = 'Toaster'

export { Toaster, toast }
