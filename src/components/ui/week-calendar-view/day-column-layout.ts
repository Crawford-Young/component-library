import {
  buildOverlapLayout,
  type MinuteWindow,
  type PositionedEvent,
  type TimedEvent,
} from './overlap'

/** The least share of the day column, on its left, that middle-day continuations take (#381). */
export const CONTINUATION_SHARE = 1 / 4
/** The most share of the day column the continuation strips grow to for their floor (#423). */
export const CONTINUATION_CAP = 1 / 2

/**
 * One day column's layout with its multi-day events' middle-day continuations (#381) drawn as
 * strips side by side (by id) in a lane down the column's left. The lane is the left quarter, or
 * wider where its strips need it: each strip is held to `stripFloor` (a fraction of the whole
 * column), so the lane grows to their count times the floor, up to half the column (#423). Past
 * that cap the strips split the half evenly, so each keeps a slice of its own that no other strip
 * or event draws over and a press reaches: a split that holds some strips to the floor and
 * stacks the rest would leave each a smaller uncovered slice. The day's other events lay out among
 * themselves by `buildOverlapLayout` in the rest of the column, the title-fit floor `minWidth` (a
 * fraction of the whole column) scaled to that space. So no other event covers a strip's slice, and
 * a strip stays inside it, leaving the rest of the column free to press and create in. One
 * exception at the cap: a chip never draws narrower than its 8px of side padding, so a slice under
 * 9px (that padding plus the chip's 1px inset) lets its chip reach past the slice by 9px less the
 * slice, under the next strip or into the rest of the column's left edge. Without continuations
 * it is exactly `buildOverlapLayout`. A continuation runs midnight to midnight, so every `window`
 * holds it.
 */
export function layoutDayColumn<T extends TimedEvent>(
  events: readonly T[],
  isContinuation: (event: T) => boolean,
  window?: MinuteWindow,
  minWidth = 0,
  stripFloor = 0,
): PositionedEvent<T>[] {
  const strips = events.filter(isContinuation).sort((a, b) => a.id.localeCompare(b.id))
  if (strips.length === 0) return buildOverlapLayout(events, window, minWidth)
  const lane = Math.min(Math.max(CONTINUATION_SHARE, strips.length * stripFloor), CONTINUATION_CAP)
  const rest = 1 - lane
  const width = lane / strips.length
  const placed = strips.map((event, i) => ({
    event,
    left: i * width,
    width,
    zIndex: i + 1,
    overlays: false,
  }))
  const others = buildOverlapLayout(
    events.filter((event) => !isContinuation(event)),
    window,
    minWidth / rest,
  ).map((p) => ({
    ...p,
    left: lane + p.left * rest,
    width: p.width * rest,
    zIndex: p.zIndex + strips.length,
  }))
  return [...placed, ...others]
}
