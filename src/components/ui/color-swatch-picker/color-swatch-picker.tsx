'use client'

import * as React from 'react'

import { eventColorVariants, type CalendarEventColor } from '@/components/ui/calendar-event-chip'
import { FOCUS_OUTLINE } from '@/lib/focus'
import { FORCED_SWATCH, FORCED_SWATCH_REST, FORCED_SWATCH_SELECTED } from '@/lib/forced-colors'
import { cn } from '@/lib/utils'

// ─── Constants ────────────────────────────────────────────────────────────────

/** The full swatch set — same list the calendar chip's color union enumerates. */
export const EVENT_COLORS: readonly CalendarEventColor[] = [
  'default',
  'blue',
  'violet',
  'indigo',
  'teal',
  'cyan',
  'sky',
  'green',
  'lime',
  'amber',
  'orange',
  'red',
  'rose',
  'pink',
  'fuchsia',
]

const SWATCH_SIZE_CLASSES = {
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
} as const

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ColorSwatchPickerProps {
  /** The selected colour; absent, no swatch is selected. */
  readonly value?: CalendarEventColor
  readonly onChange: (color: CalendarEventColor) => void
  readonly label?: string
  readonly size?: 'sm' | 'md'
  readonly className?: string
  /** Set on the group element. */
  readonly id?: string
  /** Names the group from an element elsewhere (a visible label); replaces `label`. */
  readonly 'aria-labelledby'?: string
  readonly 'aria-invalid'?: React.AriaAttributes['aria-invalid']
  readonly 'aria-describedby'?: string
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ColorSwatchPicker({
  value,
  onChange,
  label = 'Color',
  size = 'md',
  className,
  id,
  'aria-labelledby': ariaLabelledBy,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: ColorSwatchPickerProps): React.JSX.Element {
  return (
    // Consumer-requested (#242): aria-invalid is a deprecated global in ARIA 1.2 and axe still
    // accepts it on a group; the lint rule's role table predates that.
    // eslint-disable-next-line jsx-a11y/role-supports-aria-props
    <div
      id={id}
      className={cn('flex flex-wrap gap-1.5', className)}
      role="group"
      aria-label={ariaLabelledBy ? undefined : label}
      aria-labelledby={ariaLabelledBy || undefined}
      aria-invalid={ariaInvalid}
      aria-describedby={ariaDescribedBy}
    >
      {EVENT_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color: ${c}`}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={cn(
            eventColorVariants({ color: c }),
            SWATCH_SIZE_CLASSES[size],
            'cursor-pointer overflow-visible rounded-full p-0 ring-offset-background',
            `${FOCUS_OUTLINE} focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1`,
            FORCED_SWATCH,
            value === c
              ? `ring-2 ring-ring ring-offset-1 ${FORCED_SWATCH_SELECTED}`
              : FORCED_SWATCH_REST,
          )}
        />
      ))}
    </div>
  )
}

ColorSwatchPicker.displayName = 'ColorSwatchPicker'
