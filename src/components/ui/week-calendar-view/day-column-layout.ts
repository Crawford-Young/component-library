import {
  buildOverlapLayout,
  type MinuteWindow,
  type PositionedEvent,
  type TimedEvent,
} from './overlap'

/** The least share of the day column, on its left, that middle-day continuations take (#381). */
export const CONTINUATION_SHARE = 1 / 4
/**
 * The most share of the day column the continuation strip lane grows to for its floors (#423):
 * strips whose floors pass it draw as one summary instead (#465), and a lone strip or the summary
 * is held to it.
 */
export const CONTINUATION_CAP = 1 / 2
/**
 * From this many middle-day continuations on, a day column draws them as one summary strip that
 * lists them (#430), in any column, measured or not; fewer draw it only where their strip floors
 * pass the cap (`summarizesContinuations`).
 */
export const CONTINUATION_SUMMARY_AT = 4

/**
 * The width (px) each middle-day continuation strip is held to (#423, #465): two strips' 24px
 * target circles, centred 26px apart, stay clear of each other (WCAG 2.5.8's spacing exception;
 * the trigger itself is 6px narrower). Strips that can't each have it in half the column draw as
 * one #430 summary instead, so split strips always do.
 */
export const STRIP_FLOOR_PX = 26
/**
 * The width (px) the #430 continuation summary is held to, up to the strip lane's cap: a 24px
 * target inside the 1px it keeps from each side. The view takes the share against the column's
 * fractional content width from its ResizeObserver, so the target draws 24px whatever sub-pixel
 * width the column has, less at most the browser's 1/64px layout unit where the share's float
 * rounds down (#476; an integer `clientWidth` drew it as narrow as 23.78px). Where the
 * cap binds first (a 390px phone, about 19px drawn), the summary meets WCAG 2.5.8 only through
 * its spacing exception, not its size, and not beside a chip the same day (#464) or a chip in
 * the previous column whose target reaches into it (#475); both are accepted deviations (README).
 */
export const SUMMARY_FLOOR_PX = 26

/**
 * Whether a day column draws its `count` middle-day continuations as one summary strip (#430):
 * from `CONTINUATION_SUMMARY_AT` on, or from two on wherever `count` strips held to `stripFloor`
 * (a fraction of the whole column; 0 where unmeasured) don't fit in the lane's cap (#465). With
 * the view's 26px floor that is a column under 104px for two (a 7-day week at 500px or 390px)
 * and under 156px for three. A lone strip stays a strip.
 */
export function summarizesContinuations(count: number, stripFloor = 0): boolean {
  return count >= CONTINUATION_SUMMARY_AT || (count > 1 && count * stripFloor > CONTINUATION_CAP)
}

/**
 * One day column's layout with its multi-day events' middle-day continuations (#381) drawn as
 * strips side by side (by id) in a lane down the column's left. The lane is the left quarter, or
 * wider where its strips need it: each strip is held to `stripFloor` (a fraction of the whole
 * column), so the lane grows to their count times the floor (#423). Strips whose floors pass half
 * the column draw as one summary instead (`summarizesContinuations`, #465), so a split lane always
 * gives each strip its floor; a lone strip is held to the half. The day's other events lay out
 * among themselves by `buildOverlapLayout` in the rest of the column, the title-fit floor
 * `minWidth` (a fraction of the whole column) scaled to that space. So no other event covers a
 * strip, and a strip stays inside its own slice, leaving the rest of the column free to press and
 * create in. Without continuations it is exactly `buildOverlapLayout`. A continuation runs
 * midnight to midnight, so every `window` holds it.
 *
 * Where the column draws one summary strip for them all (#430), every strip is placed in one
 * lane: the width a lone strip gets (the quarter), grown to `summaryFloor` (a fraction of the
 * whole column) up to the same half.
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
  const summary = summarizesContinuations(strips.length, stripFloor)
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
