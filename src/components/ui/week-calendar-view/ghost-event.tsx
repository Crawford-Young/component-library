import * as React from 'react'
import { customColorStyle } from '@/lib/color'
import { cn } from '@/lib/utils'
import { eventColorVariants, type CalendarEventColor } from '@/components/ui/calendar-event-chip'

export interface GhostEventProps {
  readonly startSlot: number
  readonly endSlot: number
  readonly hourStart: number
  readonly hourCount: number
  readonly hourHeight?: number
  readonly color?: CalendarEventColor
  /** The dragged event's `colorHex`; when valid it wins over `color` (#277). */
  readonly colorHex?: string
  readonly label?: string
}

/** #279: no opacity anywhere, so the label keeps its full contrast; the dashed border says ghost. */
const LABEL_CLASS = 'pointer-events-none px-1 text-[9px] font-medium leading-tight'

function formatSlotTime(slot: number): string {
  const totalMins = slot * 15
  const h = Math.floor(totalMins / 60) % 12 || 12
  const m = String(totalMins % 60).padStart(2, '0')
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
}: GhostEventProps): React.JSX.Element {
  const custom = customColorStyle(colorHex)
  const top = ((startSlot / 4 - hourStart) / hourCount) * 100
  const height = Math.max(((endSlot - startSlot) / 4 / hourCount) * 100, (0.25 / hourCount) * 100)
  const showTimeLabel = endSlot - startSlot >= 2
  return (
    <div
      data-testid="ghost-event"
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 rounded border-2 border-dashed border-foreground',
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
