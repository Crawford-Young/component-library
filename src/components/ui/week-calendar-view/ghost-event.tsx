import * as React from 'react'
import { customColorStyle } from '@/lib/color'
import { MINUTES_PER_HOUR } from '@/lib/minutes'
import { cn } from '@/lib/utils'
import { eventColorVariants, type CalendarEventColor } from '@/components/ui/calendar-event-chip'

export interface GhostEventProps {
  /** Fractional slots are allowed; the label rounds to the minute. */
  readonly startSlot: number
  readonly endSlot: number
  readonly hourStart: number
  readonly hourCount: number
  readonly hourHeight?: number
  readonly color?: CalendarEventColor
  /** The dragged event's `colorHex`; when valid it wins over `color` (#277). */
  readonly colorHex?: string
  readonly label?: string
  /** Cut the ghost at the grid's edges, for a fixed hour window (#338); the label keeps the span. */
  readonly clip?: boolean
}

/** #279: no opacity anywhere, so the label keeps its full contrast; the dashed border says ghost. */
const LABEL_CLASS = 'pointer-events-none px-1 text-[9px] font-medium leading-tight'

function formatSlotTime(slot: number): string {
  const totalMins = Math.round(slot * 15)
  const h = Math.floor(totalMins / MINUTES_PER_HOUR) % 12 || 12
  const m = String(totalMins % MINUTES_PER_HOUR).padStart(2, '0')
  return `${h}:${m}`
}

export function GhostEvent({
  startSlot,
  endSlot,
  hourStart,
  hourCount,
  color,
  colorHex,
  label,
  clip = false,
}: GhostEventProps): React.JSX.Element {
  const custom = customColorStyle(colorHex)
  const spanTop = ((startSlot / 4 - hourStart) / hourCount) * 100
  const spanHeight = Math.max(
    ((endSlot - startSlot) / 4 / hourCount) * 100,
    (0.25 / hourCount) * 100,
  )
  const top = clip ? Math.max(spanTop, 0) : spanTop
  const height = clip ? Math.min(spanTop + spanHeight, 100) - top : spanHeight
  const showTimeLabel = endSlot - startSlot >= 2
  return (
    <div
      data-testid="ghost-event"
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 rounded border-2 border-dashed border-current',
        eventColorVariants({ color }),
      )}
      style={{ top: `${top}%`, height: `${height}%`, ...custom }}
    >
      {label !== undefined && (
        <span aria-hidden="true" className={LABEL_CLASS}>
          {label}
        </span>
      )}
      {label === undefined && showTimeLabel && (
        <span aria-hidden="true" className={LABEL_CLASS}>
          {formatSlotTime(startSlot)} – {formatSlotTime(endSlot)}
        </span>
      )}
    </div>
  )
}
