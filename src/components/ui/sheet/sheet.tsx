import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { FOCUS_OUTLINE } from '@/lib/focus'

const Sheet = DialogPrimitive.Root
const SheetTrigger = DialogPrimitive.Trigger
const SheetClose = DialogPrimitive.Close
const SheetPortal = DialogPrimitive.Portal

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-overlay/60 backdrop-blur-xs',
      'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:fade-in-0',
      'motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:fade-out-0',
      '[animation-duration:150ms]',
      'motion-reduce:transition-none',
      className,
    )}
    {...props}
  />
))
SheetOverlay.displayName = 'SheetOverlay'

const sheetContentVariants = cva(
  [
    'fixed z-50 bg-surface border-border shadow-lg [--panel-surface:var(--surface)]',
    'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=closed]:animate-out',
    '[animation-duration:300ms]',
    'motion-reduce:transition-none',
    'flex flex-col gap-4 overflow-y-auto p-6',
  ],
  {
    variants: {
      side: {
        top: [
          // A third of the screen, at least 12rem where that is too little, never past the screen.
          // A definite height, so percentage heights inside resolve; longer content scrolls.
          'inset-x-0 top-0 h-[max(33.333%,min(12rem,100dvh))] border-b',
          'motion-safe:data-[state=open]:slide-in-from-top-full',
          'motion-safe:data-[state=closed]:slide-out-to-top-full',
        ],
        bottom: [
          // A third of the screen, at least 12rem where that is too little, never past the screen.
          // A definite height, so percentage heights inside resolve; longer content scrolls.
          'inset-x-0 bottom-0 h-[max(33.333%,min(12rem,100dvh))] border-t',
          'motion-safe:data-[state=open]:slide-in-from-bottom-full',
          'motion-safe:data-[state=closed]:slide-out-to-bottom-full',
        ],
        left: [
          'left-0 top-0 h-full w-3/4 max-w-sm border-r',
          'motion-safe:data-[state=open]:slide-in-from-left-full',
          'motion-safe:data-[state=closed]:slide-out-to-left-full',
        ],
        right: [
          'right-0 top-0 h-full w-3/4 max-w-sm border-l',
          'motion-safe:data-[state=open]:slide-in-from-right-full',
          'motion-safe:data-[state=closed]:slide-out-to-right-full',
        ],
      },
    },
    defaultVariants: { side: 'right' },
  },
)

export type SheetContentProps = React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> &
  VariantProps<typeof sheetContentVariants>

const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(({ className, side, children, ...props }, ref) => (
  <SheetPortal>
    <SheetOverlay />
    <DialogPrimitive.Content
      ref={ref}
      data-scroll-layer=""
      className={cn(sheetContentVariants({ side }), className)}
      {...props}
    >
      <DialogPrimitive.Close
        className={`absolute right-3 top-3 inline-flex size-6 items-center justify-center rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none [@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-2.5 [@media(pointer:coarse)]:before:content-['']`}
      >
        <X className="size-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
      {children}
    </DialogPrimitive.Content>
  </SheetPortal>
))
SheetContent.displayName = 'SheetContent'

const SheetHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex flex-col space-y-1.5 text-center sm:text-left', className)}
      {...props}
    />
  ),
)
SheetHeader.displayName = 'SheetHeader'

const SheetFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'flex flex-col-reverse gap-y-2 sm:flex-row sm:justify-end sm:space-x-2',
        className,
      )}
      {...props}
    />
  ),
)
SheetFooter.displayName = 'SheetFooter'

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold leading-none tracking-tight text-foreground', className)}
    {...props}
  />
))
SheetTitle.displayName = 'SheetTitle'

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
))
SheetDescription.displayName = 'SheetDescription'

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
}
