import {
  buildOverlapLayout,
  type MinuteWindow,
  type PositionedEvent,
  type TimedEvent,
} from './overlap'

/** The share of the day column, on its left, that middle-day continuations take (#381). */
export const CONTINUATION_SHARE = 1 / 4

/**
 * One day column's layout with its multi-day events' middle-day continuations (#381) drawn as a
 * strip down the column's left quarter, side by side in it when there are several (by id). The
 * day's other events lay out among themselves by `buildOverlapLayout` in the remaining three
 * quarters, the title-fit floor `minWidth` (a fraction of the whole column) scaled to that space.
 * So no other event covers a strip and a strip covers nothing: the rest of the column stays free
 * to press and create in. Strips have no width floor, so three or more in a very narrow column
 * overlap one another (a known follow-up). Without continuations it is exactly
 * `buildOverlapLayout`. A continuation runs midnight to midnight, so every `window` holds it.
 */
export function layoutDayColumn<T extends TimedEvent>(
  events: readonly T[],
  isContinuation: (event: T) => boolean,
  window?: MinuteWindow,
  minWidth = 0,
): PositionedEvent<T>[] {
  const strips = events.filter(isContinuation).sort((a, b) => a.id.localeCompare(b.id))
  if (strips.length === 0) return buildOverlapLayout(events, window, minWidth)
  const rest = 1 - CONTINUATION_SHARE
  const width = CONTINUATION_SHARE / strips.length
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
    left: CONTINUATION_SHARE + p.left * rest,
    width: p.width * rest,
    zIndex: p.zIndex + strips.length,
  }))
  return [...placed, ...others]
}
