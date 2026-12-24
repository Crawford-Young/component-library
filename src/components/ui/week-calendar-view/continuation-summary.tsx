import * as React from 'react'
import type { CalendarEvent } from '@/components/ui/calendar-event-chip'
import type { ChipContinuation } from '@/components/ui/calendar-event-chip/continues-all-day'
import { FORCED_COLORS_EDGE } from '@/components/ui/calendar-event-chip/forced-colors-edge'
import {
  SELECTED_FORCED_COLORS,
  SELECTED_RING,
} from '@/components/ui/calendar-event-chip/selected-ring'
import { CHILD_FOCUS_BANDS, FOCUS_BANDS, HAS_HANDOFF } from '@/lib/focus'
import { cn } from '@/lib/utils'
import { ChipListPopover, type ListedChipProps } from './chip-list-popover'
import { DAY_NAMES } from '@/lib/day-names'
import { selectedEdgeCls } from './selected-edge'

export interface ContinuationSummaryProps {
  readonly day: Date
  /** The day's middle-day continuations (#381), in list order. */
  readonly events: readonly CalendarEvent[]
  /** Where the strip lane is, as a lone strip would be drawn. */
  readonly style: React.CSSProperties
  /** The window cuts the day at its top / bottom (#424): that end is square. */
  readonly cutStart: boolean
  readonly cutEnd: boolean
  /**
   * The grid is the scroll frame's last content (no after-row below it). The strip runs to the
   * grid's end, so the frame cuts its selection ring's bottom side there (#448).
   */
  readonly atFrameEnd: boolean
  readonly chipActions: (event: CalendarEvent) => ListedChipProps
  /** Each listed piece's key (#466). */
  readonly pieceKey: (event: CalendarEvent) => string
  readonly focusDay: () => void
  /** Each listed piece's whole event, for its popover's range (#427). */
  readonly continuationOf: (piece: CalendarEvent) => ChipContinuation
}

/*
 * The strip's edge: `bg-muted` is the grid's own `--surface` in dark (24 24 27), so a 1px
 * `--muted-foreground` edge marks it, 6.9:1 on the grid in dark and 4.8:1 in light (250 250 250).
 * On a pseudo-element, so it takes no layout space from the 24px target. Hidden in normal colours
 * while the button has focus, where the focus bands' own `--ring` edge sits under it; forced
 * colours keep it, as `FORCED_COLORS_EDGE` repaints it CanvasText.
 */
const SUMMARY_EDGE =
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-muted-foreground after:content-[''] [@media(forced-colors:none)]:has-[>button:focus-visible]:after:border-transparent"

/**
 * A selected strip at the frame's end draws its ring's bottom side inside it, as a chip does
 * (#436), but 2px in, as forced colours already draw it: the strip's own 1px edge keeps the
 * outer pixel, so the line has page colour each side of it there too, as the outside ring has
 * between it and the edge (#448).
 */
const SUMMARY_BOTTOM_LINE = 'before:bottom-0.5'

/**
 * The hover fill on the strip's root, under its `::before` line (#448) and focus bands: the
 * button's own fill painted over both. Where `:has()` does not work, the button keeps it, as the
 * focus bands hand off (`HAS_HANDOFF`). Both only where the pointer can hover, so a tapped strip
 * does not keep the fill. Light `--item-hover` is `--muted` itself, the strip's
 * resting fill, so light takes the next step, `--border` (#442); dark keeps `--item-hover`.
 */
const SUMMARY_HOVER =
  '[@media(hover:hover)]:has-[>button:hover]:bg-border dark:[@media(hover:hover)]:has-[>button:hover]:bg-item-hover'
const SUMMARY_BUTTON_HOVER =
  '[@media(hover:hover)]:hover:bg-border dark:[@media(hover:hover)]:hover:bg-item-hover supports-[selector(:has(*))]:[@media(hover:hover)]:hover:bg-transparent dark:supports-[selector(:has(*))]:[@media(hover:hover)]:hover:bg-transparent'

/**
 * One strip for a day's four or more middle-day continuations (#430), in the strip lane: "N events
 * continue", written down the strip, opening a list of them as chips with their own popovers.
 * Styled as a chip: the focus bands inside its box, the 1px CanvasText edge in forced colours, and
 * the chip's selection ring while any listed event is selected.
 */
export function ContinuationSummary({
  day,
  events,
  style,
  cutStart,
  cutEnd,
  atFrameEnd,
  chipActions,
  pieceKey,
  focusDay,
  continuationOf,
}: ContinuationSummaryProps): React.JSX.Element {
  const dayName = `${DAY_NAMES[day.getDay()]} ${day.getDate()}`
  const selected = events.filter((event) => chipActions(event).selected === true).length
  return (
    <div
      data-continuation-summary=""
      className={cn(
        'pointer-events-auto relative overflow-hidden rounded bg-muted text-[10px] font-medium text-foreground',
        SUMMARY_HOVER,
        SUMMARY_EDGE,
        FORCED_COLORS_EDGE,
        CHILD_FOCUS_BANDS,
        cutStart && 'rounded-t-none',
        cutEnd && 'rounded-b-none',
        selected > 0 && SELECTED_RING,
        selected > 0 && SELECTED_FORCED_COLORS,
        selected > 0 && atFrameEnd && [selectedEdgeCls(false, true), SUMMARY_BOTTOM_LINE],
      )}
      style={style}
    >
      <ChipListPopover
        trigger={
          <button
            type="button"
            className={cn(
              // pt/pb, not py: Tailwind 4's py-* is padding-block, the horizontal axis in vertical-rl.
              'flex h-full w-full items-start justify-center overflow-hidden pt-1 pb-1 [writing-mode:vertical-rl]',
              SUMMARY_BUTTON_HOVER,
              FOCUS_BANDS,
              HAS_HANDOFF,
            )}
          >
            {/* No aria-label: the name starts with the shown words (WCAG 2.5.3); the day is sr-only. */}
            {/* The writing mode again: some WebKit builds keep every button horizontal. */}
            <span className="max-h-full truncate whitespace-nowrap [writing-mode:vertical-rl]">
              {`${events.length} events continue`}
              <span className="sr-only">
                {` on ${dayName}`}
                {selected > 0 && `, ${selected} selected`}
              </span>
            </span>
          </button>
        }
        heading={`${dayName}, continuing all day`}
        side="right"
        events={events}
        chipActions={chipActions}
        pieceKey={pieceKey}
        focusDay={focusDay}
        continuationOf={continuationOf}
      />
    </div>
  )
}
