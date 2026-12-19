import * as React from 'react'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { cn } from '@/lib/utils'

export interface ChatFabProps {
  readonly onClick: () => void
  /** Replaces the default chat-bubble icon. */
  readonly icon?: React.ReactNode
  /** Accessible label for the button. */
  readonly label?: string
  /** 'fixed' pins to the bottom-right viewport corner; 'static' lets the parent own placement. */
  readonly position?: 'fixed' | 'static'
  /**
   * Lifts a `position="fixed"` button clear of a sticky bottom bar (e.g. Save / Start on a phone).
   * A number is px, a string any CSS length (`'4rem'`). The button sits at its usual 1.5rem from
   * the bottom PLUS this offset PLUS `env(safe-area-inset-bottom)`; the offset travels in the
   * `--chat-fab-bottom-offset` custom property on the button. Absent, the placement is unchanged
   * (`bottom-6`, no inline style); a non-finite number or blank string counts as absent. A string
   * must carry a unit: a unitless `'64'` is an invalid length, so `bottom` falls back to `auto`.
   * The `bottom` is a class, so a responsive `className` wins at its breakpoint: over a `BottomNav`
   * (`md:hidden`) pass `className="md:bottom-6"` to drop the lift from `md` up. A non-responsive
   * `bottom-*` or `inset-*` in `className` replaces the lift at every width. Ignored for
   * `position="static"`. Pass the bar's height; if the bar already pads for the safe area, pass
   * its height without that padding.
   */
  readonly bottomOffset?: number | string
  readonly className?: string
}

const BOTTOM_OFFSET_VAR = '--chat-fab-bottom-offset'
// Written out in full: Tailwind only emits a class it finds as a literal in the source.
// The var name inside must match BOTTOM_OFFSET_VAR; change the two together.
const OFFSET_BOTTOM =
  'bottom-[calc(1.5rem+var(--chat-fab-bottom-offset)+env(safe-area-inset-bottom,0px))]'

/** A usable offset as a CSS length, or undefined for absent, non-finite or blank values. */
function toLength(value: number | string | undefined): string | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? `${value}px` : undefined
  return value?.trim() ? value : undefined
}

export function ChatFab({
  onClick,
  icon,
  label = 'Open AI assistant',
  position = 'fixed',
  bottomOffset,
  className,
}: ChatFabProps): React.JSX.Element {
  const length = position === 'fixed' ? toLength(bottomOffset) : undefined
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      style={
        length === undefined ? undefined : ({ [BOTTOM_OFFSET_VAR]: length } as React.CSSProperties)
      }
      className={cn(
        position === 'fixed'
          ? `fixed ${length === undefined ? 'bottom-6' : OFFSET_BOTTOM} right-6 z-30`
          : 'static',
        'flex h-14 w-14 items-center justify-center rounded-full',
        'bg-accent text-accent-foreground',
        'shadow-xl shadow-accent/30',
        'transition-transform duration-150 hover:scale-105 active:scale-95',
        `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`,
        'motion-reduce:transition-none motion-reduce:hover:scale-100',
        className,
      )}
    >
      {icon ?? (
        <svg
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )}
    </button>
  )
}
