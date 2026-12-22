'use client'

import * as React from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface ConfirmDialogProps {
  readonly title: React.ReactNode
  /** What confirming does. Any content, lists included. */
  readonly description: React.ReactNode
  /** Names the action: "Delete goal", not "OK". */
  readonly confirmLabel: React.ReactNode
  readonly cancelLabel?: React.ReactNode
  /** Replaces `confirmLabel` while an async `onConfirm` runs. */
  readonly pendingLabel?: React.ReactNode
  readonly tone?: 'default' | 'destructive'
  /**
   * The dialog closes when this returns. If it returns a promise, the dialog stays open and cannot
   * be confirmed again or dismissed until the promise settles: it closes on resolve and stays open
   * on reject. The rejection is not reported anywhere, so show or log the error in here (toast,
   * then rethrow). Give work that may hang its own timeout.
   */
  readonly onConfirm: () => void | Promise<unknown>
  /** Controls the dialog, together with `onOpenChange`. Not needed with a `trigger`. */
  readonly open?: boolean
  readonly onOpenChange?: (open: boolean) => void
  /** A button that opens the dialog. */
  readonly trigger?: React.ReactElement
  /** Added to the dialog's content box. */
  readonly className?: string
}

const PENDING_CLASS = 'aria-disabled:pointer-events-none aria-disabled:opacity-50'

/**
 * One question with one action. For more than one action, or a form, compose the `AlertDialog` or
 * `FormDialog` parts instead.
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  pendingLabel = 'Working…',
  tone = 'default',
  onConfirm,
  open,
  onOpenChange,
  trigger,
  className,
}: ConfirmDialogProps): React.JSX.Element {
  const [ownOpen, setOwnOpen] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  // Counts openings, so work left over from an earlier one cannot close or reset a later one.
  const openingRef = React.useRef(0)
  const openerRef = React.useRef<HTMLElement | null>(null)
  const isOpen = open ?? ownOpen
  const [wasOpen, setWasOpen] = React.useState(isOpen)

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    // Not reset on closing: the label would change back while the dialog fades out.
    if (isOpen) setPending(false)
  }

  React.useEffect(
    () => () => {
      openingRef.current += 1
    },
    [isOpen],
  )

  function changeOpen(next: boolean): void {
    setOwnOpen(next)
    onOpenChange?.(next)
  }

  function confirm(event: React.MouseEvent): void {
    // Radix closes on click; closing is decided here.
    event.preventDefault()
    // Still clickable while it fades out, so a double click would confirm twice.
    if (pending || !isOpen) return
    const result = onConfirm()
    if (!(result instanceof Promise)) {
      changeOpen(false)
      return
    }
    const opening = openingRef.current
    setPending(true)
    result.then(
      () => {
        if (opening === openingRef.current) changeOpen(false)
      },
      () => {
        if (opening === openingRef.current) setPending(false)
      },
    )
  }

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(next) => {
        if (next || !pending) changeOpen(next)
      }}
    >
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent
        // A phone keeps a 1rem gutter each side; the parts' own box runs edge to edge there.
        className={cn('max-w-[calc(100vw-2rem)] sm:max-w-lg', className)}
        // Radix returns focus only to its own trigger, and drops it without one.
        onOpenAutoFocus={() => {
          openerRef.current = document.activeElement as HTMLElement | null
        }}
        onCloseAutoFocus={() => openerRef.current?.focus()}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>{description}</div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {/* aria-disabled, not disabled: a disabled button would drop the keyboard focus. */}
          <AlertDialogCancel aria-disabled={pending || undefined} className={PENDING_CLASS}>
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            aria-disabled={pending || undefined}
            aria-busy={pending || undefined}
            className={cn(
              buttonVariants({ variant: tone === 'destructive' ? 'destructive' : 'default' }),
              PENDING_CLASS,
            )}
            onClick={confirm}
          >
            {pending ? pendingLabel : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

ConfirmDialog.displayName = 'ConfirmDialog'
