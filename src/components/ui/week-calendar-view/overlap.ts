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
/** Each indent level keeps this share of the width left by the level above it. */
const INDENT_KEEP = 2 / 3

interface Placed<T> {
  readonly event: T
  readonly start: number
  readonly end: number
  readonly group: Group<T>
  readonly column: number
}

interface Group<T> {
  /** Creation order: a later group is nested at least as deep as an earlier one it overlaps. */
  readonly order: number
  readonly firstStart: number
  readonly indent: number
  readonly columns: Placed<T>[][]
}

function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end
}

/**
 * Overlay layout for one day column (#268). A long event keeps its full width; an event starting
 * inside it is drawn on top, indented from the left. Only events starting within 30 minutes of a
 * group's first event share columns side by side. Overlap is measured on the drawn height, which
 * is never under `MIN_VISUAL_MINUTES`.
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
      const indent = overlapping.reduce((max, p) => Math.max(max, p.group.indent + 1), 0)
      group = { order: groupCount++, firstStart: item.start, indent, columns: [] }
      column = 0
    }
    const entry: Placed<T> = { ...item, group, column }
    ;(group.columns[column] ??= []).push(entry)
    placed.push(entry)
  }

  return placed.map((p, i) => {
    const span = INDENT_KEEP ** p.group.indent
    const width = span / p.group.columns.length
    return {
      event: p.event,
      left: 1 - span + p.column * width,
      width,
      zIndex: i + 1,
    }
  })
}
