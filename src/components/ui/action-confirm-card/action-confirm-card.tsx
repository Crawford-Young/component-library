'use client'
import * as React from 'react'
import { Check, X } from 'lucide-react'
import { COARSE_TARGET } from '@/lib/coarse-target'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

export interface ActionConfirmCardProps {
  readonly action: string
  readonly entityType: 'habit' | 'goal' | 'event' | 'activity'
  readonly date?: string
  readonly time?: string
  readonly detail?: string
  readonly onConfirm: () => void
  readonly onDeny: (reason: string) => void
}

type CardState = 'pending' | 'denying' | 'confirmed' | 'denied'

const STATUS_FOCUS = `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring`

export function ActionConfirmCard({
  action,
  entityType,
  date,
  time,
  detail,
  onConfirm,
  onDeny,
}: ActionConfirmCardProps): React.JSX.Element {
  const [state, setState] = React.useState<CardState>('pending')
  const [reason, setReason] = React.useState('')
  const cardRef = React.useRef<HTMLDivElement>(null)
  const statusRef = React.useRef<HTMLSpanElement>(null)
  const denyRef = React.useRef<HTMLButtonElement>(null)
  // Set when the pressed button, which is about to unmount, had focus inside the card.
  const moveFocus = React.useRef(false)

  React.useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    // `onConfirm` / `onDeny` may have sent focus elsewhere: leave it there.
    const active = document.activeElement
    if (active !== document.body && !cardRef.current!.contains(active)) return
    const target = state === 'pending' ? denyRef : statusRef
    target.current!.focus()
  }, [state])

  function noteFocus(): void {
    moveFocus.current = cardRef.current!.contains(document.activeElement)
  }

  function handleConfirm(): void {
    noteFocus()
    setState('confirmed')
    onConfirm()
  }

  function handleDenyClick(): void {
    setState('denying')
  }

  function handleCancel(): void {
    noteFocus()
    setState('pending')
    setReason('')
  }

  function handleSend(): void {
    noteFocus()
    setState('denied')
    onDeny(reason)
  }

  const answered = state === 'confirmed' || state === 'denied'
  const dateTime = [date, time].filter(Boolean).join(' · ')

  return (
    <div ref={cardRef} className="rounded-lg border border-border bg-card p-4 shadow-xs">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-card-foreground">{action}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {dateTime}
            <span
              className={cn(
                dateTime && 'ml-2',
                'rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide',
                entityType === 'habit' && 'bg-info/10 text-info-text',
                entityType === 'goal' && 'bg-chart-4/15 text-foreground',
                entityType === 'event' && 'bg-success/5 dark:bg-success/10 text-success-text',
                entityType === 'activity' && 'bg-warning/10 text-warning-text',
              )}
            >
              {entityType}
            </span>
          </p>
          {detail && <p className="mt-1 text-xs text-muted-foreground">{detail}</p>}
        </div>

        <div className="flex shrink-0">
          {!answered && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Confirm"
                onClick={handleConfirm}
                className={`flex h-8 w-8 ${COARSE_TARGET} items-center justify-center rounded-full bg-success/10 text-success-text transition-colors hover:bg-success/20 ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                ref={denyRef}
                type="button"
                aria-label="Deny"
                onClick={handleDenyClick}
                className={`flex h-8 w-8 ${COARSE_TARGET} items-center justify-center rounded-full bg-destructive/10 text-destructive-text transition-colors hover:bg-destructive/20 ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {/* Always rendered: a live region added with its text already in it may not be read. Empty, it
            takes no room beside the buttons. */}
          <span
            ref={statusRef}
            role="status"
            tabIndex={-1}
            className={cn(
              answered && `rounded-full px-2 py-1 text-xs font-medium ${STATUS_FOCUS}`,
              state === 'confirmed' && 'bg-success/5 dark:bg-success/10 text-success-text',
              state === 'denied' && 'bg-destructive/10 text-destructive-text',
            )}
          >
            {state === 'confirmed' ? 'Confirmed' : state === 'denied' ? 'Declined' : null}
          </span>
        </div>
      </div>

      {state === 'denying' && (
        <div className="mt-3 space-y-2">
          <input
            type="text"
            aria-label="Reason for denying"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why not? (optional)"
            className={`w-full rounded-md border border-input bg-background px-3 py-1.5 ${COARSE_TARGET} text-sm text-foreground placeholder:text-muted-foreground ${FOCUS_OUTLINE} focus-visible:ring-1 focus-visible:ring-ring`}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              aria-label="Cancel"
              onClick={handleCancel}
              className={`rounded-md px-3 py-1 ${COARSE_TARGET} text-xs text-muted-foreground transition-colors hover:text-foreground ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
            >
              Cancel
            </button>
            <button
              type="button"
              aria-label="Send"
              onClick={handleSend}
              className={`rounded-md bg-primary px-3 py-1 ${COARSE_TARGET} text-xs font-medium text-primary-foreground transition-colors hover:bg-accent-hover ${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
