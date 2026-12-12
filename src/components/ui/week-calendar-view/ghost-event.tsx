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
  // #279: the frame's opacity already dims the label. A named colour's label is dimmed again; a
  // custom colour may sit right at 4.5:1 with its text, so its label is not.
  const labelCls = cn(
    'pointer-events-none px-1 text-[9px] font-medium leading-tight',
    custom === undefined && 'opacity-80',
  )
  const top = ((startSlot / 4 - hourStart) / hourCount) * 100
  const height = Math.max(((endSlot - startSlot) / 4 / hourCount) * 100, (0.25 / hourCount) * 100)
  const showTimeLabel = endSlot - startSlot >= 2
  return (
    <div
      data-testid="ghost-event"
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 rounded border-2 border-dashed opacity-60',
        eventColorVariants({ color }),
      )}
      style={{ top: `${top}%`, height: `${height}%`, ...custom }}
    >
      {label !== undefined && (
        <span aria-hidden="true" className={labelCls}>
          {label}
        </span>
      )}
      {label === undefined && showTimeLabel && (
        <span aria-hidden="true" className={labelCls}>
          {formatSlotTime(startSlot)} – {formatSlotTime(endSlot)}
        </span>
      )}
    </div>
  )
}
