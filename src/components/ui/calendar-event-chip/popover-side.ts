import type { PopoverContentProps } from '@radix-ui/react-popover'

/** Gap Radix keeps between a popover and the viewport edge, in px. */
export const POPOVER_COLLISION_PADDING_PX = 8

/**
 * The least height, px, a popover below or above its trigger keeps: a heading and a few rows.
 * Under it on both sides, the popover opens over the trigger instead (#445).
 */
export const MIN_POPOVER_ROOM_PX = 160

/**
 * Where a popover opens: Radix `PopoverContent`'s `side` and `sideOffset`. `side` reads Radix's
 * own union first: the declaration build prints public `side` unions (Sheet) in the order their
 * literals first appear, so a bare `'right' | 'bottom'` here, checked before Radix's, reordered
 * them wherever this module was imported first.
 */
export interface PopoverPlacement {
  readonly side: Extract<PopoverContentProps['side'], 'right' | 'bottom'>
  readonly sideOffset: number
}

/**
 * Internal (not exported from the barrel): where a popover `widthPx` wide, `sideOffset` from its
 * trigger `el`, opens. Radix only flips `right` to `left`; neither fits beside a narrow trigger on
 * a phone (#206), so the popover drops below it there, where Radix's shift keeps it inside the
 * viewport (and its flip lifts it above where only that side has room). A trigger that leaves no
 * room below or above it either (a middle-day strip running a window taller than the viewport,
 * #445) gets the popover pulled up over it, to the top of its visible part, so it opens on screen
 * with the room below that. The chip's event popover and `WeekCalendarView`'s #430 continuation
 * list.
 */
export function popoverPlacementFor(
  el: HTMLElement,
  widthPx: number,
  sideOffset: number,
): PopoverPlacement {
  const rect = el.getBoundingClientRect()
  const needed = widthPx + POPOVER_COLLISION_PADDING_PX
  if (window.innerWidth - rect.right >= needed || rect.left >= needed) {
    return { side: 'right', sideOffset }
  }
  const room = MIN_POPOVER_ROOM_PX + sideOffset + POPOVER_COLLISION_PADDING_PX
  if (window.innerHeight - rect.bottom >= room || rect.top >= room) {
    return { side: 'bottom', sideOffset }
  }
  return {
    side: 'bottom',
    sideOffset: Math.max(rect.top, POPOVER_COLLISION_PADDING_PX) - rect.bottom,
  }
}
