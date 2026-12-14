import { localDayStart } from '@/lib/day-span'

interface TimedEvent {
  /** Breaks the last sort tie, so the layout never depends on input order. */
  readonly id: string
  readonly start: string
  readonly end: string
}

/** Where an event sits in its day column: fractions of the column's width, and its stacking. */
export interface PositionedEvent<T extends TimedEvent> {
  readonly event: T
  /** Left edge as a fraction (0-1) of the day column's width. */
  readonly left: number
  /** Width as a fraction (0-1) of the day column's width. */
  readonly width: number
  /** Stacking order: later starts sit on top. Starts at 1. */
  readonly zIndex: number
  /** Drawn over part of an earlier event it overlaps in time (#287), not only beside one. */
  readonly overlays: boolean
}

export const MINUTES_PER_HOUR = 60
export const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR
/** The grid draws no chip shorter than this, so layout measures overlap on it too. */
export const MIN_VISUAL_MINUTES = 15
/** Events starting less than this far after a group's first event share its columns. */
const GROUP_WINDOW_MINUTES = 30
/** A later event overlaps an earlier one only right of this share of its width (its title). */
const INDENT_SHARE = 1 / 3
/** Where the title starts: no later event ever covers this share of an earlier one's width. */
const TITLE_START_SHARE = 1 / 6
/** While at most this many drawn spans overlap at one instant, every event is a quarter wide. */
const MAX_SPANS_AT_QUARTER = 4
/** Float slack when comparing fractions of the day column. */
const EPS = 1e-9

/**
 * A drawn time span in local wall-clock minutes of the start's day, as the grid draws it (#284):
 * on a DST day real instants and the grid's minutes disagree.
 */
interface Span {
  readonly start: number
  readonly end: number
}

interface Timed<T> extends Span {
  readonly event: T
  /** The end instant (epoch ms), only to break sort ties between equal drawn spans. */
  readonly rawEnd: number
}

/** Minutes since LOCAL midnight, from local getters (a DST day is not 24h of these). */
export function minutesOfDay(d: Date): number {
  return d.getHours() * MINUTES_PER_HOUR + d.getMinutes()
}

/** A drawn time span in local wall-clock minutes of the start's day. */
export interface WallClockSpan {
  readonly start: number
  readonly end: number
}

/**
 * The span as the week grid draws it (#284, #299): local wall-clock minutes of `from`'s day, an
 * end on a later local day reading as 24:00. Layout and drawing share this, so they cannot drift.
 */
export function wallClockSpan(from: Date, to: Date): WallClockSpan {
  const day = (d: Date): number => localDayStart(d).getTime()
  return {
    start: minutesOfDay(from),
    end: day(to) > day(from) ? MINUTES_PER_DAY : minutesOfDay(to),
  }
}

/** The part of the day the grid shows, in local wall-clock minutes. */
export interface MinuteWindow {
  readonly start: number
  readonly end: number
}

const WHOLE_DAY: MinuteWindow = { start: 0, end: MINUTES_PER_DAY }

/** What the grid draws of an event: its span clipped to the window, and which edges were cut. */
export interface DrawnSpan extends WallClockSpan {
  readonly cutStart: boolean
  readonly cutEnd: boolean
}

/**
 * The span the grid draws for an event in `window` (default the whole day), or null when none of
 * it lies inside (#338). Clipped to the window and never under `MIN_VISUAL_MINUTES`: a chip that
 * short at the window's end sits up so it ends there, as one before midnight ends at 24:00.
 */
export function drawnSpan(
  from: Date,
  to: Date,
  window: MinuteWindow = WHOLE_DAY,
): DrawnSpan | null {
  const span = wallClockSpan(from, to)
  if (span.start >= window.end || (span.start < window.start && span.end <= window.start)) {
    return null
  }
  const start = Math.min(Math.max(span.start, window.start), window.end - MIN_VISUAL_MINUTES)
  const end = Math.max(Math.min(span.end, window.end), start + MIN_VISUAL_MINUTES)
  return { start, end, cutStart: span.start < window.start, cutEnd: span.end > window.end }
}

/** Events whose boxes split one region of the day column into side-by-side columns. */
interface Group<T> {
  /** Events starting under 30 minutes after this join: the first start, or a forced joiner's. */
  anchor: number
  readonly columns: Timed<T>[][]
}

/** Horizontal extent as fractions (0-1) of the day column's width. */
interface Box {
  readonly left: number
  readonly width: number
}

/** One layout pass, by sorted index: each event's box and its group's first event. */
interface Pass {
  readonly boxes: readonly Box[]
  readonly founders: readonly number[]
}

/** A region [left, right] of the day column, fractions (0-1) of its width. */
interface Slot {
  readonly left: number
  readonly right: number
}

function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end
}

/** Whether boxes `i` and `j` share any of the column's width; side-by-side columns only touch. */
function sharesWidth(boxes: readonly Box[], i: number, j: number): boolean {
  const a = boxes[i]!
  const b = boxes[j]!
  return a.left < b.left + b.width - EPS && b.left < a.left + a.width - EPS
}

/**
 * The widest region of the day column that covers none of `boxes`' left `share`: against each
 * box it lies entirely beside the box or starts past that share of it. On a tie, the rightmost,
 * so a later event sits right of (on top of) the earlier ones it ties between.
 */
function widestFreeSlot(boxes: readonly Box[], share: number): Slot {
  const lefts = [0, ...boxes.flatMap((b) => [b.left + b.width * share, b.left + b.width])]
  lefts.sort((a, b) => a - b)
  let best: Slot = { left: 0, right: 0 }
  for (const left of lefts) {
    // Every box this left edge doesn't clear (it starts inside the box's guarded share or before
    // the box) must lie wholly to the right of the slot.
    let right = 1
    for (const b of boxes) {
      if (left < b.left + b.width * share - EPS) right = Math.min(right, b.left)
    }
    if (right - left > best.right - best.left - EPS) best = { left, right }
  }
  return best
}

/** The narrowest width `item` may take: a quarter, or 1/n while n > 4 spans overlap in it. */
function widthFloor<T>(spans: readonly Span[], item: Timed<T>): number {
  let peak = 0
  for (const s of spans) {
    // The most spans overlap where one of them starts, so checking those instants suffices.
    const t = Math.max(s.start, item.start)
    if (t >= item.end || t >= s.end) continue
    peak = Math.max(peak, spans.filter((x) => x.start <= t && t < x.end).length)
  }
  return 1 / Math.max(MAX_SPANS_AT_QUARTER, peak)
}

/**
 * A region at least `need` wide for a group to split into columns, or null if none fits. Clear of
 * every earlier box's left third where that leaves room; otherwise the floor wins over the third,
 * and the group takes just `need` at the right of the widest slot clear of every box's leftmost
 * sixth, where the title starts.
 */
function fittingSlot(boxes: readonly Box[], need: number): Slot | null {
  const clearOfThird = widestFreeSlot(boxes, INDENT_SHARE)
  if (clearOfThird.right - clearOfThird.left > need - EPS) return clearOfThird
  const clearOfTitle = widestFreeSlot(boxes, TITLE_START_SHARE)
  if (clearOfTitle.right - clearOfTitle.left > need - EPS) {
    return { left: clearOfTitle.right - need, right: clearOfTitle.right }
  }
  return null
}

/**
 * One layout pass over `timed` (sorted). Groups and columns depend on times alone: an event joins
 * the newest group it overlaps whose first event started under 30 minutes before it (any newest
 * group it overlaps, if it is in `joinAnyway`), else starts a group. So of two events in different
 * groups that overlap in time, the one in the newer group also starts later and is drawn on top.
 */
function layoutPass<T>(
  timed: readonly Timed<T>[],
  floors: readonly number[],
  joinAnyway: ReadonlySet<number>,
): Pass {
  const groups: Group<T>[] = []
  const groupOf: number[] = []
  const columnOf: number[] = []
  const founders: number[] = []
  for (const [i, item] of timed.entries()) {
    let g = -1
    for (let j = 0; j < i; j++) if (overlaps(timed[j]!, item)) g = Math.max(g, groupOf[j]!)
    const forced = joinAnyway.has(i) && g !== -1
    if (forced) groups[g]!.anchor = item.start
    if (g === -1 || (!forced && item.start - groups[g]!.anchor >= GROUP_WINDOW_MINUTES)) {
      g = groups.length
      groups.push({ anchor: item.start, columns: [] })
      founders[g] = i
    }
    const columns = groups[g]!.columns
    let column = columns.findIndex((col) => col.every((p) => !overlaps(p, item)))
    if (column === -1) column = columns.length
    ;(columns[column] ??= []).push(item)
    groupOf.push(g)
    columnOf.push(column)
  }

  // Regions in group order, each clear of the boxes of earlier groups' events that any of its
  // members overlaps in time; its columns split it evenly, never under the members' floors.
  const boxes: Box[] = []
  const boxesBelow = (members: readonly number[]): Box[] =>
    boxes.filter((_, j) => members.some((m) => overlaps(timed[j]!, timed[m]!)))
  const assign = (members: readonly number[], slot: Slot, columns: number): void => {
    const width = (slot.right - slot.left) / columns
    for (const m of members) {
      boxes[m] = { left: slot.left + (columns > 1 ? columnOf[m]! : 0) * width, width }
    }
  }
  for (const [g, group] of groups.entries()) {
    const members = timed.flatMap((_, i) => (groupOf[i] === g ? [i] : []))
    const columns = group.columns.length
    const need = Math.max(...members.map((m) => floors[m]!)) * columns
    const slot = fittingSlot(boxesBelow(members), need)
    if (slot !== null) {
      assign(members, slot, columns)
      continue
    }
    // No room for its columns at the floor: the members stack as successive overlays instead,
    // each in its own slot. One that still can't reach its floor keeps the widest slot clear of
    // every title start.
    for (const m of members) {
      const below = boxesBelow([m])
      assign([m], fittingSlot(below, floors[m]!) ?? widestFreeSlot(below, TITLE_START_SHARE), 1)
    }
  }
  return { boxes, founders: groupOf.map((g) => founders[g]!) }
}

/**
 * Overlay layout for one day column (#268). A long event keeps its full width; an event starting
 * inside it is drawn on top, nested past the left third of every earlier event it overlaps or in
 * the free space beside it, in the widest such slot. Only events starting within 30 minutes of a
 * group's first event share columns side by side; a later event that would otherwise stay under
 * its width floor joins the newest group it overlaps as one more column. Overlap is measured on
 * the drawn height in local wall-clock minutes (so on a DST day too), which is never under
 * `MIN_VISUAL_MINUTES` and never runs past local midnight, or past `window` when one is given
 * (#338): then events are laid out on their clipped spans and those wholly outside it left out.
 *
 * What holds, for every later (higher) event over an earlier one it overlaps in time:
 * - always: it never covers the earlier event's leftmost sixth, where the title starts;
 * - it covers none of the earlier event's left third unless it is held at its group's floor
 *   (≤ 1/4);
 * - the width floor (a quarter while at most four drawn spans overlap at one instant within the
 *   event, else 1/n for n such spans) holds wherever a slot clear of every title start has room
 *   for it; on a plausible workday it always does (the fuzz in the tests pins it).
 *
 * `minWidth` (a fraction of the column, capped at all of it) raises every event's floor to the
 * narrowest box that still shows a title (#362): the view passes it from the column's measured
 * pixel width. A group whose columns would split under it stacks instead, the first event full
 * width and each later one an overlay held to the same floor. An event whose own floor is already
 * at least `minWidth` lays out as without it; 0 (the default) changes nothing.
 */
export function buildOverlapLayout<T extends TimedEvent>(
  events: readonly T[],
  window?: MinuteWindow,
  minWidth = 0,
): PositionedEvent<T>[] {
  const timed: Timed<T>[] = events.flatMap((event) => {
    // Local wall-clock minutes, as `getEventStyle` draws the chip: an end on a later day reads as
    // 24:00, and a chip under its minimum height is drawn up to end at 24:00, not past midnight.
    const finish = new Date(event.end)
    const span = drawnSpan(new Date(event.start), finish, window)
    return span === null
      ? []
      : [{ event, start: span.start, end: span.end, rawEnd: finish.getTime() }]
  })
  // By start; on a tie the longer event first, so the shorter one is drawn on top of it. Then by
  // raw end and id, so equal spans never depend on input order.
  timed.sort(
    (a, b) =>
      a.start - b.start ||
      b.end - a.end ||
      b.rawEnd - a.rawEnd ||
      a.event.id.localeCompare(b.event.id),
  )
  const titleFloor = Math.min(1, minWidth)
  const floors = timed.map((item) => Math.max(widthFloor(timed, item), titleFloor))

  // Only an event that had to stack as an overlay of its own can end up under its floor. Then its
  // group's first event joins the newest group it overlaps next pass, and later events within 30
  // minutes of that join follow. Each pass forces a new event, so this ends within n+1 passes.
  const joinAnyway = new Set<number>()
  for (;;) {
    const { boxes, founders } = layoutPass(timed, floors, joinAnyway)
    const narrow = boxes.findIndex(
      (box, i) => box.width < floors[i]! - EPS && !joinAnyway.has(founders[i]!),
    )
    if (narrow === -1) {
      return timed.map((item, i) => ({
        event: item.event,
        ...boxes[i]!,
        zIndex: i + 1,
        overlays: timed.some(
          (other, j) => j < i && overlaps(other, item) && sharesWidth(boxes, i, j),
        ),
      }))
    }
    joinAnyway.add(founders[narrow]!)
  }
}
