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
 * From this many middle-day continuations on, a day column draws them as one summary strip that
 * lists them (#430): past three, the split lane left each strip a few px or less.
 */
export const CONTINUATION_SUMMARY_AT = 4
/**
 * In a phone-width column, from this many middle-day continuations on the column draws the
 * summary (#441): there even two or three split strips are under the 24px target size.
 */
export const CONTINUATION_SUMMARY_AT_PHONE = 2

/**
 * Whether a day column draws its `count` middle-day continuations as one summary strip (#430):
 * from `CONTINUATION_SUMMARY_AT` on, or from `CONTINUATION_SUMMARY_AT_PHONE` in a phone-width
 * column (#441), one where the summary's own floor `summaryFloor` (a fraction of the whole column;
 * 0 where unmeasured) passes the strip lane's cap. That is a column under twice the floor (52px
 * for the view's 26px), as in a 390px phone's 7-day view; a 1-day phone view keeps its strips.
 */
export function summarizesContinuations(count: number, summaryFloor = 0): boolean {
  const at =
    summaryFloor > CONTINUATION_CAP ? CONTINUATION_SUMMARY_AT_PHONE : CONTINUATION_SUMMARY_AT
  return count >= at
}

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
 *
 * Where `summarizesContinuations` says so (#430: four strips on, or two on in a phone column,
 * #441) the column draws one summary strip for them all, so every strip is placed in one lane:
 * the width a lone strip gets (the quarter), grown to `summaryFloor` (a fraction of the whole
 * column) up to the same half.
 */
export function layoutDayColumn<T extends TimedEvent>(
  events: readonly T[],
  isContinuation: (event: T) => boolean,
  window?: MinuteWindow,
  minWidth = 0,
  stripFloor = 0,
  summaryFloor = 0,
): PositionedEvent<T>[] {
  const strips = events.filter(isContinuation).sort((a, b) => a.id.localeCompare(b.id))
  if (strips.length === 0) return buildOverlapLayout(events, window, minWidth)
  const summary = summarizesContinuations(strips.length, summaryFloor)
  const floor = summary ? summaryFloor : strips.length * stripFloor
  const lane = Math.min(Math.max(CONTINUATION_SHARE, floor), CONTINUATION_CAP)
  const rest = 1 - lane
  const width = summary ? lane : lane / strips.length
  const placed = strips.map((event, i) => ({
    event,
    left: summary ? 0 : i * width,
    width,
    zIndex: summary ? 1 : i + 1,
    overlays: false,
  }))
  const above = summary ? 1 : strips.length
  const others = buildOverlapLayout(
    events.filter((event) => !isContinuation(event)),
    window,
    minWidth / rest,
  ).map((p) => ({
    ...p,
    left: lane + p.left * rest,
    width: p.width * rest,
    zIndex: p.zIndex + above,
  }))
  return [...placed, ...others]
}
