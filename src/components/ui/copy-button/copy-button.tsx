'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, X } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Whatever shuts screen readers out of the rest of the page while it is open. */
const MODAL = 'dialog, [aria-modal="true"]'

/** How long a result shows before the button goes back to its own content. */
const RESULT_MS = 2000

export type CopyResult = 'copied' | 'failed'

export interface CopyButtonProps extends Omit<ButtonProps, 'value' | 'asChild'> {
  /** The text to put on the clipboard. */
  readonly value: string
  /**
   * Called once the copy has succeeded or failed, e.g. to toast. The button already announces the
   * result to screen readers.
   */
  readonly onCopyResult?: (result: CopyResult) => void
  readonly copiedLabel?: string
  readonly failedLabel?: string
}

interface ShownResult {
  readonly status: CopyResult
  /** Tells two results in a row apart, so the second is announced and timed afresh. */
  readonly id: number
}

/**
 * Copies `value` and shows the result in place of its content for two seconds. The accessible name
 * is `children` (or `aria-label`) throughout. `size="icon"` shows results as an icon only.
 *
 * The result is announced from a status region at the end of the body (or of the modal around the
 * button), added after mount. Beside the button it would take part in the parent's layout, and
 * inside it many screen readers would not see it, because a button's children are presentational.
 */
export const CopyButton = React.forwardRef<HTMLButtonElement, CopyButtonProps>(
  (
    {
      value,
      onCopyResult,
      copiedLabel = 'Copied',
      failedLabel = 'Copy failed',
      onClick,
      size,
      className,
      children,
      ...props
    },
    ref,
  ) => {
    const [result, setResult] = React.useState<ShownResult | null>(null)
    const buttonRef = React.useRef<HTMLButtonElement | null>(null)
    React.useImperativeHandle(ref, () => buttonRef.current!, [])
    const [statusHost, setStatusHost] = React.useState<Element | null>(null)

    React.useEffect(() => {
      setStatusHost(buttonRef.current!.closest(MODAL) ?? document.body)
    }, [])

    React.useEffect(() => {
      if (result === null) return undefined
      const timer = setTimeout(() => setResult(null), RESULT_MS)
      return () => clearTimeout(timer)
    }, [result])

    async function copy(): Promise<void> {
      let status: CopyResult = 'copied'
      try {
        // `navigator.clipboard` is missing outside a secure context, which throws here too.
        await navigator.clipboard.writeText(value)
      } catch {
        status = 'failed'
      }
      setResult((previous) => ({ status, id: (previous?.id ?? 0) + 1 }))
      onCopyResult?.(status)
    }

    const iconOnly = size === 'icon'
    const label = result?.status === 'failed' ? failedLabel : copiedLabel
    const ResultIcon = result?.status === 'failed' ? X : Check

    return (
      <>
        <Button
          ref={buttonRef}
          type="button"
          size={size}
          // Holds the visually hidden text below, which is absolutely positioned: without this it
          // escapes a scrolling container and makes the whole page scroll.
          className={cn('relative', className)}
          onClick={(event) => {
            onClick?.(event)
            if (!event.defaultPrevented) void copy()
          }}
          {...props}
        >
          {/* Hidden from sight, not removed, while a result shows: this is the accessible name. */}
          <span className={result ? 'sr-only' : 'contents'}>
            {children ?? (
              <>
                <Copy aria-hidden="true" className="size-4" />
                <span className={iconOnly ? 'sr-only' : undefined}>Copy</span>
              </>
            )}
          </span>
          {result && (
            <span aria-hidden="true" className="contents">
              <ResultIcon className="size-4" />
              {!iconOnly && label}
            </span>
          )}
        </Button>
        {statusHost &&
          createPortal(
            // The explicit `aria-live` is what keeps Radix from hiding it behind an open dialog.
            <span role="status" aria-live="polite" className="sr-only">
              {result && <span key={result.id}>{label}</span>}
            </span>,
            statusHost,
          )}
      </>
    )
  },
)
CopyButton.displayName = 'CopyButton'
