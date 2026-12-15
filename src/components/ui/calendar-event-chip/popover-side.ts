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

/** Computed `overflow-y` values that clip a box's content. */
const CLIPPING_OVERFLOW = /auto|scroll|hidden|clip/

/** Computed `position` values that make a box an absolute descendant's containing block. */
const POSITIONED = /^(relative|absolute|fixed|sticky)$/

/** A vertical span in viewport px. */
interface Span {
  readonly top: number
  readonly bottom: number
}

/**
 * The top and bottom of `el`'s visible part: its box clipped by the viewport and by every
 * ancestor below `body` that clips its overflow and clips `el` (a consumer's scroll frame, #447).
 * An ancestor's overflow clips only boxes whose containing-block chain runs through it, so the
 * walk skips a `display: contents` box (no box to clip by), skips an absolute box's ancestors
 * short of its positioned containing block, and stops past a fixed box (its containing block is
 * the viewport). Containing blocks made by `transform` / `filter` / `contain` are not read, so
 * a clip such an ancestor makes may be missed (the part comes out too large, as before #447).
 * Where the clipped part would be empty, it is the viewport's part alone: the trigger was just
 * pressed, so something of it shows.
 */
function visibleSpan(el: HTMLElement, rect: DOMRect): Span {
  const viewport: Span = {
    top: Math.max(rect.top, 0),
    bottom: Math.min(rect.bottom, window.innerHeight),
  }
  let { top, bottom } = viewport
  // The position of the last box on `el`'s containing-block chain.
  let position = getComputedStyle(el).position
  for (
    let a = el.parentElement;
    a && a !== document.body && position !== 'fixed';
    a = a.parentElement
  ) {
    const style = getComputedStyle(a)
    if (style.display === 'contents') continue
    if (position === 'absolute' && !POSITIONED.test(style.position)) continue
    position = style.position
    if (!CLIPPING_OVERFLOW.test(style.overflowY)) continue
    const frame = a.getBoundingClientRect()
    top = Math.max(top, frame.top)
    bottom = Math.min(bottom, frame.bottom)
  }
  return bottom > top ? { top, bottom } : viewport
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
 *
 * Given the popover's own height, `heightPx` (border included), below or above is taken only
 * where it holds the popover whole, else over the trigger where that does (#449): a side with
 * the least room but not the content opened a list shorter than its content. Where nothing holds
 * it whole, the least room decides, as without a height.
 *
 * The visible part is the trigger's box inside the viewport and every ancestor that clips it
 * (#447): below or above counts only where that edge of the trigger is visible, and the popover
 * pulled over the trigger starts at the visible part's top, so a trigger a consumer's scroll frame
 * clips at both ends gets the popover over what the frame shows. The room above and below is
 * still measured to the viewport, not the frame: a popover opening below or above (Radix's flip)
 * a trigger whose edge the frame shows can cover the consumer's content past the frame, such as
 * a header above it.
 */
export function popoverPlacementFor(
  el: HTMLElement,
  widthPx: number,
  sideOffset: number,
  heightPx?: number,
): PopoverPlacement {
  const rect = el.getBoundingClientRect()
  const needed = widthPx + POPOVER_COLLISION_PADDING_PX
  if (window.innerWidth - rect.right >= needed || rect.left >= needed) {
    return { side: 'right', sideOffset }
  }
  const visible = visibleSpan(el, rect)
  // The room beyond each edge; none where something clips that edge.
  const below = rect.bottom > visible.bottom ? 0 : window.innerHeight - rect.bottom
  const above = rect.top < visible.top ? 0 : rect.top
  const overTop = Math.max(visible.top, POPOVER_COLLISION_PADDING_PX)
  const over: PopoverPlacement = { side: 'bottom', sideOffset: overTop - rect.bottom }
  if (heightPx !== undefined) {
    const whole = heightPx + sideOffset + POPOVER_COLLISION_PADDING_PX
    if (below >= whole || above >= whole) return { side: 'bottom', sideOffset }
    if (window.innerHeight - overTop - POPOVER_COLLISION_PADDING_PX >= heightPx) return over
  }
  const room = MIN_POPOVER_ROOM_PX + sideOffset + POPOVER_COLLISION_PADDING_PX
  if (below >= room || above >= room) {
    return { side: 'bottom', sideOffset }
  }
  return over
}
