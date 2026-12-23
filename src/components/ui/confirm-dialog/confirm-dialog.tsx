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
   * then rethrow). Give work that may hang its own timeout. If this throws instead of returning, the
   * dialog also stays open and usable, and the error is reported as for any event handler.
   *
   * Return the promise: a call that returns nothing (TanStack Query's `mutate`, not `mutateAsync`)
   * counts as finished at once.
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

/** One press of the confirm button whose promise has not been dealt with yet. */
interface Run {
  readonly resolved: boolean
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof (value as PromiseLike<unknown> | null | undefined)?.then === 'function'
}

/**
 * A held Enter clicks a focused button again and again. Without this, holding it would confirm the
 * next question of a parent that keeps the dialog open, or reopen the dialog from its trigger.
 */
function ignoreHeldEnter(event: React.KeyboardEvent): void {
  if (event.repeat && event.key === 'Enter') event.preventDefault()
}

const PENDING_CLASS = 'aria-disabled:pointer-events-none aria-disabled:opacity-50'

/**
 * One question with one action. For more than one action, or a form, compose the `AlertDialog` or
 * `FormDialog` parts instead.
 *
 * On closing, focus goes back to whatever had it when the dialog opened. If that element is gone by
 * then (the deleted row's own button, or the menu item that opened the dialog), focus may land on
 * `<body>`: move it somewhere sensible yourself.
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
  const [run, setRun] = React.useState<Run | null>(null)
  const openerRef = React.useRef<HTMLElement | null>(null)
  const isOpen = open ?? ownOpen
  const [wasOpen, setWasOpen] = React.useState(isOpen)
  const pending = run !== null
  // Follows `pending` while open, then holds: the label must not change while the dialog fades out.
  const [showsPending, setShowsPending] = React.useState(pending)

  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    // Work left over from an earlier opening must not close or reset a later one.
    setRun(null)
  }
  if (isOpen && showsPending !== pending) setShowsPending(pending)

  // An effect, not the promise's own callback: it does not run after an unmount, when the parent may
  // be showing another dialog, and it waits while a React <Activity> hides this one.
  React.useEffect(() => {
    if (!run?.resolved) return
    // Also when the parent keeps `open` true: the dialog is then ready for its next question.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- runs once per confirmed press, in the same batch as the parent's own close, so the idle label never shows in between
    setRun(null)
    setOwnOpen(false)
    onOpenChange?.(false)
  }, [run, onOpenChange])

  function changeOpen(next: boolean): void {
    setOwnOpen(next)
    onOpenChange?.(next)
  }

  function confirm(event: React.MouseEvent): void {
    // Radix closes on click; closing is decided here.
    event.preventDefault()
    // `detail` counts the clicks of a double click: the later ones never confirm, or they would
    // answer the next question when the parent keeps the dialog open. Keyboard clicks have 0.
    // `isOpen`: the button stays clickable while the dialog fades out.
    if (event.detail > 1 || pending || !isOpen) return
    const result: unknown = onConfirm()
    if (!isThenable(result)) {
      changeOpen(false)
      return
    }
    const started: Run = { resolved: false }
    const settle = (next: Run | null): void =>
      setRun((current) => (current === started ? next : current))
    setRun(started)
    Promise.resolve(result).then(
      () => settle({ resolved: true }),
      () => settle(null),
    )
  }

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(next) => {
        if (next || !pending) changeOpen(next)
      }}
    >
      {trigger && (
        <AlertDialogTrigger asChild onKeyDown={ignoreHeldEnter}>
          {trigger}
        </AlertDialogTrigger>
      )}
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
          <AlertDialogCancel
            aria-disabled={showsPending || undefined}
            className={PENDING_CLASS}
            onKeyDown={ignoreHeldEnter}
          >
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            aria-disabled={showsPending || undefined}
            aria-busy={showsPending || undefined}
            className={cn(
              buttonVariants({ variant: tone === 'destructive' ? 'destructive' : 'default' }),
              PENDING_CLASS,
            )}
            onClick={confirm}
            onKeyDown={ignoreHeldEnter}
          >
            {showsPending ? pendingLabel : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

ConfirmDialog.displayName = 'ConfirmDialog'
