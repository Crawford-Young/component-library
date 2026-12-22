'use client'

import * as React from 'react'
import { Check, Copy, X } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'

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
 * is `children` (or `aria-label`) throughout; the result is announced from a status region beside
 * the button. `size="icon"` shows results as an icon only.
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
      children,
      ...props
    },
    ref,
  ) => {
    const [result, setResult] = React.useState<ShownResult | null>(null)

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
          ref={ref}
          type="button"
          size={size}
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
        <span role="status" className="sr-only">
          {result && <span key={result.id}>{label}</span>}
        </span>
      </>
    )
  },
)
CopyButton.displayName = 'CopyButton'
