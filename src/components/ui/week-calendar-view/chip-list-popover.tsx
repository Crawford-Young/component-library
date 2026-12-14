import * as React from 'react'
import {
  CalendarEventChip,
  type CalendarEvent,
  type CalendarEventChipProps,
} from '@/components/ui/calendar-event-chip'
import { ChipContinuesAllDayContext } from '@/components/ui/calendar-event-chip/continues-all-day'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** The chip props a grid chip and a listed chip share: selection and popover actions. */
export type ListedChipProps = Pick<
  CalendarEventChipProps,
  | 'use24h'
  | 'selected'
  | 'onSelectToggle'
  | 'onClick'
  | 'onEdit'
  | 'onDelete'
  | 'onToggleComplete'
  | 'lockLabel'
  | 'unlockLabel'
  | 'onToggleLock'
  | 'onEditActivity'
  | 'onDuplicate'
  | 'renderPopover'
>

// A listed chip is a plain row: no drag, so no resize strips, and a 24px (44px coarse) target.
const LISTED_CHIP_CLS =
  '[&>button]:min-h-6 [@media(pointer:coarse)]:[&>button]:min-h-11 [&_[data-resize]]:hidden'
const LISTED_CHIP_STYLE: React.CSSProperties = {}

/** Focus fell to the page: its element was removed (a deleted chip, an unmounted list). */
function focusLost(): boolean {
  return document.activeElement === document.body
}

export interface ChipListPopoverProps {
  /** The button that opens the list. */
  readonly trigger: React.ReactElement
  /** The list's heading, which names it. */
  readonly heading: string
  readonly side: 'top' | 'bottom' | 'right'
  readonly events: readonly CalendarEvent[]
  readonly chipActions: (event: CalendarEvent) => ListedChipProps
  /** Focuses the trigger's day header, where focus goes when the trigger leaves with the list open. */
  readonly focusDay: () => void
  /** The listed events are middle days (#381): each chip says it continues all day. */
  readonly continuesAllDay?: boolean
}

/**
 * A list of a day's events as chips, each opening its own popover with the grid chip's actions,
 * opened from `trigger`: the #371 hidden-event markers and the #430 continuation summary.
 */
export function ChipListPopover({
  trigger,
  heading,
  side,
  events,
  chipActions,
  focusDay,
  continuesAllDay = false,
}: ChipListPopoverProps): React.JSX.Element {
  const headingId = React.useId()
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const contentRef = React.useRef<HTMLDivElement>(null)
  const n = events.length
  // A listed event deleted or moved away takes its chip, and the focus on it, away: the list
  // (still open, a focusable dialog) takes the focus back.
  React.useEffect(() => {
    if (focusLost()) contentRef.current?.focus()
  }, [n])
  return (
    <Popover>
      <PopoverTrigger asChild ref={triggerRef}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent
        ref={contentRef}
        aria-labelledby={headingId}
        onCloseAutoFocus={(e) => {
          // The trigger left with its list open (its day's last listed event deleted or moved):
          // there is no trigger to return to, so the day's header takes the focus.
          if (triggerRef.current === null && focusLost()) {
            e.preventDefault()
            focusDay()
          }
        }}
        side={side}
        align="start"
        collisionPadding={8}
        className="w-64 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-2"
      >
        <p id={headingId} className="mb-1.5 px-1 text-xs font-semibold text-foreground">
          {heading}
        </p>
        <ul className="space-y-1">
          {events.map((event) => (
            <li key={event.id}>
              <ChipContinuesAllDayContext.Provider value={continuesAllDay}>
                <CalendarEventChip
                  event={event}
                  style={LISTED_CHIP_STYLE}
                  expanded
                  className={LISTED_CHIP_CLS}
                  {...chipActions(event)}
                />
              </ChipContinuesAllDayContext.Provider>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
