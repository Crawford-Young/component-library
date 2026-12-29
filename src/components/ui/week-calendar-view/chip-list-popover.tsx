import * as React from 'react'
import {
  CalendarEventChip,
  type CalendarEvent,
  type CalendarEventChipProps,
} from '@/components/ui/calendar-event-chip'
import {
  ChipContinuesAllDayContext,
  type ChipContinuation,
} from '@/components/ui/calendar-event-chip/continues-all-day'
import {
  POPOVER_COLLISION_PADDING_PX,
  popoverPlacementFor,
  type PopoverPlacement,
} from '@/components/ui/calendar-event-chip/popover-side'
import { useReturnFocus } from '@/components/ui/calendar-event-chip/return-focus'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/** The chip props a grid chip and a listed chip share: selection and popover actions. */
export type ListedChipProps = Pick<
  CalendarEventChipProps,
  | 'use24h'
  | 'selected'
  | 'onSelectToggle'
  | 'tapToSelect'
  | 'onClick'
  | 'onEdit'
  | 'onDelete'
  | 'onToggleComplete'
  | 'lockLabel'
  | 'unlockLabel'
  | 'lockedLabel'
  | 'onToggleLock'
  | 'onEditActivity'
  | 'onDuplicate'
  | 'renderPopover'
>

// A listed chip is a plain row: no drag, so no resize strips, and a 24px (44px coarse) target.
const LISTED_CHIP_CLS =
  '[&>button]:min-h-6 [@media(pointer:coarse)]:[&>button]:min-h-11 [&_[data-resize]]:hidden'
const LISTED_CHIP_STYLE: React.CSSProperties = {}
/** The list's width in px. Keep in sync with its `w-64` class. */
const LIST_WIDTH_PX = 256
/** The gap, px, between the list and its trigger. */
const LIST_SIDE_OFFSET_PX = 4
/** A `right` list's placement before it first opens: beside the trigger, as on a desktop. */
const BESIDE: PopoverPlacement = { side: 'right', sideOffset: LIST_SIDE_OFFSET_PX }

/** Focus fell to the page: its element was removed (a deleted chip, an unmounted list). */
function focusLost(): boolean {
  return document.activeElement === document.body
}

export interface ChipListPopoverProps {
  /** The button that opens the list. */
  readonly trigger: React.ReactElement
  /** The list's heading, which names it. */
  readonly heading: string
  /**
   * Where the list opens. `right` is beside the trigger where either side has room for it (Radix
   * flips it left), else below it, as the chip's own popover (#206), and over it where a trigger
   * taller than the viewport leaves no room below or above it either (#445). Below or above only
   * where that side holds the whole list, else over the trigger where that does (#449).
   */
  readonly side: 'top' | 'bottom' | 'right'
  readonly events: readonly CalendarEvent[]
  readonly chipActions: (event: CalendarEvent) => ListedChipProps
  /** Each listed piece's key (#466): a consumer id may equal a generated one. */
  readonly pieceKey: (event: CalendarEvent) => string
  /** Focuses the trigger's day header, where focus goes when the trigger leaves with the list open. */
  readonly focusDay: () => void
  /**
   * Set where the listed events are middle days (#381): each chip says it continues all day, and
   * its popover gives the whole event's range (#427) this returns for it.
   */
  readonly continuationOf?: (piece: CalendarEvent) => ChipContinuation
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
  pieceKey,
  focusDay,
  continuationOf,
}: ChipListPopoverProps): React.JSX.Element {
  const headingId = React.useId()
  const triggerRef = React.useRef<HTMLButtonElement>(null)
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const returnFocus = useReturnFocus(triggerRef)
  const n = events.length
  // A `right` list's placement, picked from the room around the trigger and the list's own
  // height as the list mounts (#449), before it paints.
  const [placed, setPlaced] = React.useState<PopoverPlacement>(BESIDE)
  const contentMounted = React.useCallback(
    (el: HTMLDivElement | null) => {
      contentRef.current = el
      if (el === null || side !== 'right') return
      // Its content's height, whatever room it was last given, plus its border.
      const heightPx = el.scrollHeight + el.offsetHeight - el.clientHeight
      setPlaced(
        popoverPlacementFor(triggerRef.current!, LIST_WIDTH_PX, LIST_SIDE_OFFSET_PX, heightPx),
      )
    },
    [side],
  )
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
        ref={contentMounted}
        aria-labelledby={headingId}
        onInteractOutside={returnFocus.onInteractOutside}
        onCloseAutoFocus={(e) => {
          returnFocus.onCloseAutoFocus(e)
          // The trigger left with its list open (its day's last listed event deleted or moved):
          // there is no trigger to return to, so the day's header takes the focus.
          if (triggerRef.current === null && focusLost()) focusDay()
        }}
        side={side === 'right' ? placed.side : side}
        sideOffset={side === 'right' ? placed.sideOffset : LIST_SIDE_OFFSET_PX}
        align="start"
        collisionPadding={POPOVER_COLLISION_PADDING_PX}
        className="w-64 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-2"
      >
        <p id={headingId} className="mb-1.5 px-1 text-xs font-semibold text-foreground">
          {heading}
        </p>
        <ul className="space-y-1">
          {events.map((event) => (
            <li key={pieceKey(event)}>
              <ChipContinuesAllDayContext.Provider value={continuationOf?.(event) ?? null}>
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
