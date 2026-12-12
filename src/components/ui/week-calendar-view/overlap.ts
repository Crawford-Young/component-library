interface TimedEvent {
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
}

const MS_PER_MINUTE = 60_000
/** The grid draws no chip shorter than this, so layout measures overlap on it too. */
export const MIN_VISUAL_MINUTES = 15
/** Events starting less than this far after a group's first event share its columns. */
const GROUP_WINDOW_MINUTES = 30
/** A nested group is indented by this share of the event it nests in, clearing its title. */
const INDENT_SHARE = 1 / 3

/** A drawn time span in epoch milliseconds. */
interface Span {
  readonly start: number
  readonly end: number
}

interface Placed<T> extends Span {
  readonly event: T
  readonly group: Group<T>
  readonly column: number
}

interface Group<T> {
  /** Creation order: a later group is nested at least as deep as an earlier one it overlaps. */
  readonly order: number
  readonly firstStart: number
  /** The group's horizontal region, fractions of the day column; its columns split it evenly. */
  readonly left: number
  readonly right: number
  readonly columns: Placed<T>[][]
}

function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end
}

/** Horizontal extent as fractions (0-1) of the day column's width. */
interface Box {
  readonly left: number
  readonly width: number
}

function boxOf<T>(p: Placed<T>): Box {
  const width = (p.group.right - p.group.left) / p.group.columns.length
  return { left: p.group.left + p.column * width, width }
}

/**
 * Overlay layout for one day column (#268). A long event keeps its full width; an event starting
 * inside it is drawn on top, nested in the topmost event it overlaps and indented by a third of
 * that event's width, so it never covers that event's title. Only events starting within 30
 * minutes of a group's first event share columns side by side. Overlap is measured on the drawn
 * height, which is never under `MIN_VISUAL_MINUTES`.
 */
export function buildOverlapLayout<T extends TimedEvent>(
  events: readonly T[],
): PositionedEvent<T>[] {
  const timed = events.map((event) => {
    const start = new Date(event.start).getTime()
    const end = Math.max(new Date(event.end).getTime(), start + MIN_VISUAL_MINUTES * MS_PER_MINUTE)
    return { event, start, end }
  })
  // By start; on a tie the longer event first, so the shorter one is drawn on top of it.
  timed.sort((a, b) => a.start - b.start || b.end - a.end)

  let groupCount = 0
  const placed: Placed<T>[] = []
  for (const item of timed) {
    const overlapping = placed.filter((p) => overlaps(p, item))
    // The most recently created joinable group is the deepest one.
    const [join] = overlapping
      .map((p) => p.group)
      .filter((g) => item.start - g.firstStart < GROUP_WINDOW_MINUTES * MS_PER_MINUTE)
      .sort((a, b) => b.order - a.order)
    let group: Group<T>
    let column: number
    if (join !== undefined) {
      group = join
      column = group.columns.findIndex((col) => col.every((p) => !overlaps(p, item)))
      if (column === -1) column = group.columns.length
    } else {
      // Every overlapping group is past its join window, so its columns (and boxes) are final.
      const parent = overlapping[overlapping.length - 1]
      let left = 0
      let right = 1
      if (parent !== undefined) {
        const p = boxOf(parent)
        left = p.left + p.width * INDENT_SHARE
        right = p.left + p.width
      }
      group = { order: groupCount++, firstStart: item.start, left, right, columns: [] }
      column = 0
    }
    const entry: Placed<T> = { ...item, group, column }
    ;(group.columns[column] ??= []).push(entry)
    placed.push(entry)
  }

  return placed.map((p, i) => ({ event: p.event, ...boxOf(p), zIndex: i + 1 }))
}
