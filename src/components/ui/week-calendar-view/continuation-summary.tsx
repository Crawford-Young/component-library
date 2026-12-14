import * as React from 'react'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import { FORCED_COLORS_EDGE } from '@/components/ui/calendar-event-chip/forced-colors-edge'
import { CHILD_FOCUS_BANDS, FOCUS_BANDS, HAS_HANDOFF } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { ChipListPopover, type ListedChipProps } from './chip-list-popover'
import { DAY_NAMES } from './sleep-zone-marker'

export interface ContinuationSummaryProps {
  readonly day: Date
  /** The day's middle-day continuations (#381), in lane order. */
  readonly events: readonly CalendarEvent[]
  /** Where the strip lane is, as a lone strip would be drawn. */
  readonly style: React.CSSProperties
  /** The window cuts the day at its top / bottom (#424): that end is square. */
  readonly cutStart: boolean
  readonly cutEnd: boolean
  readonly chipActions: (event: CalendarEvent) => ListedChipProps
  readonly focusDay: () => void
}

/**
 * One strip for a day's four or more middle-day continuations (#430), in the strip lane: "N events
 * continue", written down the strip, opening a list of them as chips with their own popovers.
 * Styled as a chip: the focus bands inside its box, and the 1px CanvasText edge in forced colours.
 */
export function ContinuationSummary({
  day,
  events,
  style,
  cutStart,
  cutEnd,
  chipActions,
  focusDay,
}: ContinuationSummaryProps): React.JSX.Element {
  const dayName = `${DAY_NAMES[day.getDay()]} ${day.getDate()}`
  return (
    <div
      data-continuation-summary=""
      className={cn(
        'pointer-events-auto relative overflow-hidden rounded bg-muted text-[10px] font-medium text-foreground',
        FORCED_COLORS_EDGE,
        CHILD_FOCUS_BANDS,
        cutStart && 'rounded-t-none',
        cutEnd && 'rounded-b-none',
      )}
      style={style}
    >
      <ChipListPopover
        trigger={
          <button
            type="button"
            className={cn(
              'flex h-full w-full items-start justify-center overflow-hidden py-1 [writing-mode:vertical-rl] hover:bg-item-hover',
              FOCUS_BANDS,
              HAS_HANDOFF,
            )}
          >
            {/* No aria-label: the name starts with the shown words (WCAG 2.5.3); the day is sr-only. */}
            <span className="truncate whitespace-nowrap">
              {`${events.length} events continue`}
              <span className="sr-only">{` on ${dayName}`}</span>
            </span>
          </button>
        }
        heading={`${dayName}, continuing all day`}
        side="right"
        events={events}
        chipActions={chipActions}
        focusDay={focusDay}
        continuesAllDay
      />
    </div>
  )
}
