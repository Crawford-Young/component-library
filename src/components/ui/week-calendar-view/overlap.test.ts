import { afterEach, describe, expect, it } from 'vitest'
import { MINUTES_PER_DAY } from '@/lib/minutes'
import {
  buildOverlapLayout,
  drawnSpan,
  MIN_VISUAL_MINUTES,
  minutesOfDay,
  wallClockSpan,
  type PositionedEvent,
} from './overlap'

/** The 20k-day fuzz tests take ~3s alone; under parallel suites they passed Vitest's 5s default. */
const FUZZ_TIMEOUT_MS = 30_000

interface TestEvent {
  readonly id: string
  readonly start: string
  readonly end: string
}

const e = (id: string, start: string, end: string): TestEvent => ({ id, start, end })

const DAY = '2026-05-04'
const at = (id: string, from: string, to: string): TestEvent =>
  e(id, `${DAY}T${from}:00`, `${DAY}T${to}:00`)

const EPS = 1e-9
const MS_PER_MINUTE = 60_000

/** Seeded PRNG (mulberry32), so the random layouts are the same on every run. */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function minuteIso(minutes: number): string {
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0')
  const mm = String(minutes % 60).padStart(2, '0')
  return `${DAY}T${hh}:${mm}:00`
}

/** Overlap on the drawn height, which is never under MIN_VISUAL_MINUTES. */
function visuallyOverlap(a: TestEvent, b: TestEvent): boolean {
  const span = (x: TestEvent): [number, number] => {
    const start = new Date(x.start).getTime()
    const end = Math.max(new Date(x.end).getTime(), start + MIN_VISUAL_MINUTES * MS_PER_MINUTE)
    return [start, end]
  }
  const [as, ae] = span(a)
  const [bs, be] = span(b)
  return as < be && bs < ae
}

/** Visual spans (never under MIN_VISUAL_MINUTES) overlapping one instant within `e`'s span, most. */
function peakOverlap(events: readonly TestEvent[], e: TestEvent): number {
  const span = (x: TestEvent): readonly [number, number] => {
    const start = new Date(x.start).getTime()
    return [start, Math.max(new Date(x.end).getTime(), start + MIN_VISUAL_MINUTES * MS_PER_MINUTE)]
  }
  const [eStart, eEnd] = span(e)
  let peak = 0
  for (const s of events.map(span)) {
    const t = Math.max(s[0], eStart)
    if (t >= eEnd || t >= s[1]) continue
    peak = Math.max(peak, events.map(span).filter(([a, b]) => a <= t && t < b).length)
  }
  return peak
}

/** Up to this many overlapping spans, every event is at least a quarter wide. */
const MAX_SPANS_AT_QUARTER = 4
const QUARTER = 1 / 4
const SLIVER = 0.2

/**
 * A busy workday, as in the #268 review's fuzz: an 08:30-17:00 Work block plus 3-8 meetings on a
 * 15-minute grid from 09:00, of typical lengths. Seeded LCG, so every run sees the same days.
 */
function fuzzedWorkdays(): TestEvent[][] {
  const TRIALS = 20_000
  const DURATIONS = [5, 15, 30, 30, 30, 45, 60, 60, 60, 90, 120]
  const SLOTS = 32
  const SLOT_MINUTES = 15
  let seed = 999
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  const days: TestEvent[][] = []
  for (let t = 0; t < TRIALS; t++) {
    const count = 3 + Math.floor(random() * 6)
    const events = [at('work', '08:30', '17:00')]
    for (let i = 0; i < count; i++) {
      const startMin = 9 * 60 + Math.floor(random() * SLOTS) * SLOT_MINUTES
      const duration = DURATIONS[Math.floor(random() * DURATIONS.length)]!
      events.push(e(`e${i}`, minuteIso(startMin), minuteIso(startMin + duration)))
    }
    days.push(events)
  }
  return days
}

/**
 * The column layout #268 replaced (0.46.0): first-fit columns in start order, each event
 * 1 / (1 + the highest column among the events it overlaps) wide, measured on real times.
 */
function columnLayoutWidths(events: readonly TestEvent[]): number[] {
  const sorted = [...events].sort(
    (a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
  )
  const columnEnds: number[] = []
  const assigned = sorted.map((event) => {
    const start = new Date(event.start).getTime()
    const end = new Date(event.end).getTime()
    let column = columnEnds.findIndex((colEnd) => colEnd <= start)
    if (column === -1) column = columnEnds.length
    columnEnds[column] = end
    return { start, end, column }
  })
  return assigned.map((a) => {
    let maxColumn = a.column
    for (const o of assigned)
      if (o.start < a.end && o.end > a.start) maxColumn = Math.max(maxColumn, o.column)
    return 1 / (maxColumn + 1)
  })
}

function box(
  result: readonly PositionedEvent<TestEvent>[],
  id: string,
): PositionedEvent<TestEvent> {
  const found = result.find((r) => r.event.id === id)
  if (found === undefined) throw new Error(`no layout for ${id}`)
  return found
}

function expectBox(
  result: readonly PositionedEvent<TestEvent>[],
  id: string,
  left: number,
  width: number,
): void {
  const b = box(result, id)
  expect(b.left, `${id} left`).toBeCloseTo(left, 6)
  expect(b.width, `${id} width`).toBeCloseTo(width, 6)
}

describe('buildOverlapLayout', () => {
  it('returns empty array for no events', () => {
    expect(buildOverlapLayout([])).toEqual([])
  })

  it('gives three events starting within 30 minutes of the first a third of the column each', () => {
    const result = buildOverlapLayout([
      at('a', '09:00', '10:00'),
      at('b', '09:05', '10:00'),
      at('c', '09:10', '10:00'),
    ])
    expectBox(result, 'a', 0, 1 / 3)
    expectBox(result, 'b', 1 / 3, 1 / 3)
    expectBox(result, 'c', 2 / 3, 1 / 3)
  })

  it('gives a lone event the full column width', () => {
    const result = buildOverlapLayout([at('1', '09:00', '10:00')])
    expect(result).toEqual([
      { event: at('1', '09:00', '10:00'), left: 0, width: 1, zIndex: 1, overlays: false },
    ])
  })

  it('keeps an all-day block full width and indents short events inside it by a third', () => {
    const result = buildOverlapLayout([
      at('work', '08:30', '17:00'),
      at('water-1', '10:00', '10:05'),
      at('water-2', '12:30', '12:35'),
      at('water-3', '15:00', '15:05'),
    ])
    expectBox(result, 'work', 0, 1)
    for (const id of ['water-1', 'water-2', 'water-3']) expectBox(result, id, 1 / 3, 2 / 3)
  })

  it('sets two events with the same start side by side in halves', () => {
    const result = buildOverlapLayout([at('a', '18:00', '19:00'), at('b', '18:00', '19:00')])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
  })

  it('shares columns between overlapping events that start 15 minutes apart', () => {
    const result = buildOverlapLayout([at('a', '09:00', '10:00'), at('b', '09:15', '10:15')])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
  })

  it('indents an event starting 45 minutes into another instead of splitting it', () => {
    const result = buildOverlapLayout([at('a', '09:00', '11:00'), at('b', '09:45', '10:45')])
    expectBox(result, 'a', 0, 1)
    expectBox(result, 'b', 1 / 3, 2 / 3)
  })

  it('does not share columns when exactly 30 minutes apart', () => {
    const result = buildOverlapLayout([at('a', '12:00', '12:45'), at('b', '12:30', '13:00')])
    expectBox(result, 'a', 0, 1)
    expectBox(result, 'b', 1 / 3, 2 / 3)
  })

  it('draws back-to-back 15-minute events each at full width', () => {
    const result = buildOverlapLayout([
      at('stretch', '07:00', '07:15'),
      at('breakfast', '07:15', '07:30'),
      at('shower', '07:30', '07:45'),
    ])
    for (const id of ['stretch', 'breakfast', 'shower']) expectBox(result, id, 0, 1)
  })

  it('lays out on the 15-minute visual height, so back-to-back 5-minute events do not overlap', () => {
    // 07:00-07:05 is drawn 15 minutes tall, so 07:10 sits on top of it, not beside it.
    const result = buildOverlapLayout([at('a', '07:00', '07:05'), at('b', '07:10', '07:15')])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
    const spaced = buildOverlapLayout([at('a', '07:00', '07:05'), at('b', '07:15', '07:20')])
    expectBox(spaced, 'a', 0, 1)
    expectBox(spaced, 'b', 0, 1)
  })

  it('lays a sub-minimum event before midnight out where the grid draws it, ending at 24:00', () => {
    // 23:55-24:00 is drawn 23:45-24:00 so it stays on the grid; that overlaps 23:40-23:50
    // (drawn to 23:55), and the two start 5 minutes apart, so they share columns.
    const result = buildOverlapLayout([
      at('a', '23:40', '23:50'),
      e('b', `${DAY}T23:55:00`, '2026-05-05T00:00:00'),
    ])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
  })

  it('treats adjacent events (end === start) as non-overlapping', () => {
    const result = buildOverlapLayout([at('1', '09:00', '10:00'), at('2', '10:00', '11:00')])
    expectBox(result, '1', 0, 1)
    expectBox(result, '2', 0, 1)
  })

  it('nests a deeper indent for an event starting inside an indented one', () => {
    // b is indented inside a; c starts 45 min into b (and 1h30 into a): one level deeper.
    const result = buildOverlapLayout([
      at('a', '08:00', '17:00'),
      at('b', '09:00', '12:00'),
      at('c', '09:45', '10:30'),
    ])
    expectBox(result, 'a', 0, 1)
    expectBox(result, 'b', 1 / 3, 2 / 3)
    // offset 1 - (2/3)^2 = 5/9, span 4/9
    expectBox(result, 'c', 5 / 9, 4 / 9)
  })

  it('splits the indented group into columns when events start together inside a block', () => {
    const result = buildOverlapLayout([
      at('work', '08:30', '17:00'),
      at('design', '10:30', '11:30'),
      at('code', '10:45', '11:45'),
    ])
    expectBox(result, 'work', 0, 1)
    // span 2/3 split in two columns of 1/3
    expectBox(result, 'design', 1 / 3, 1 / 3)
    expectBox(result, 'code', 2 / 3, 1 / 3)
  })

  it('reuses a group column that is free again instead of adding one', () => {
    // b and c share a's group (both start < 30 min after 09:00); c starts after a ends.
    const result = buildOverlapLayout([
      at('a', '09:00', '09:15'),
      at('b', '09:00', '10:00'),
      at('c', '09:20', '09:50'),
    ])
    expectBox(result, 'b', 0, 1 / 2)
    expectBox(result, 'a', 1 / 2, 1 / 2)
    expectBox(result, 'c', 1 / 2, 1 / 2)
  })

  it('measures group membership against the first start only, never chaining', () => {
    // b joins a (20 min); c is 20 min after b but 40 after a, so it starts its own group.
    const result = buildOverlapLayout([
      at('a', '09:00', '11:00'),
      at('b', '09:20', '11:00'),
      at('c', '09:40', '10:30'),
    ])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
    // c clears a's left third at [1/6, 1/2] or b's at [2/3, 1]; equal widths break rightward.
    expectBox(result, 'c', 2 / 3, 1 / 3)
  })

  it('places a new group clear of the left third of every event it overlaps', () => {
    // Reviewer probe: measured from the day column, c sat at [1/3, 1] and covered b entirely.
    // [1/6, 1/2] (past a's third) and [2/3, 1] (past b's) tie; the tie breaks to the right.
    const result = buildOverlapLayout([
      at('a', '09:00', '11:00'),
      at('b', '09:29', '11:00'),
      at('c', '09:30', '10:30'),
    ])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
    expectBox(result, 'c', 2 / 3, 1 / 3)
  })

  it("puts an event starting inside a split group past its right column's left third", () => {
    const result = buildOverlapLayout([
      at('work', '08:30', '17:00'),
      at('design', '10:30', '11:30'),
      at('code', '10:45', '11:45'),
      at('water', '11:00', '11:05'),
    ])
    expectBox(result, 'work', 0, 1)
    expectBox(result, 'design', 1 / 3, 1 / 3)
    expectBox(result, 'code', 2 / 3, 1 / 3)
    // Four spans overlap at 11:00, so water is at least a quarter wide. Past code's left third
    // (and design's) leaves only 2/9, so it takes a quarter past code's leftmost sixth instead.
    expectBox(result, 'water', 3 / 4, 1 / 4)
  })

  it('places a new group with no earlier overlapping event across the whole column', () => {
    const result = buildOverlapLayout([at('a', '09:00', '09:30'), at('b', '10:00', '10:30')])
    expectBox(result, 'b', 0, 1)
  })

  it('never lets a higher event cover the title start of one it overlaps (random layouts)', () => {
    const random = mulberry32(268)
    const LAYOUTS = 500
    const CHAINS = 300
    const STEP_MINUTES = 5
    const DAY_STEPS = 12 * 12
    const MAX_DURATION_STEPS = 48
    const pick = (max: number): number => Math.floor(random() * max)
    const layouts: TestEvent[][] = []
    for (let n = 0; n < LAYOUTS; n++) {
      const count = 2 + pick(9)
      const events: TestEvent[] = []
      for (let i = 0; i < count; i++) {
        const startMin = 8 * 60 + pick(DAY_STEPS) * STEP_MINUTES
        const duration = (1 + pick(MAX_DURATION_STEPS)) * STEP_MINUTES
        events.push(e(`${n}-${i}`, minuteIso(startMin), minuteIso(startMin + duration)))
      }
      layouts.push(events)
    }
    // Chains: an optional long block, then meetings each starting 30-60 min after the last and
    // lasting longer than that gap, so every one overlaps the one before.
    for (let n = 0; n < CHAINS; n++) {
      const events: TestEvent[] = []
      if (random() < 0.5) events.push(e(`c${n}-block`, minuteIso(7 * 60), minuteIso(20 * 60)))
      let startMin = 7 * 60 + pick(12) * STEP_MINUTES
      const count = 3 + pick(10)
      for (let i = 0; i < count; i++) {
        const gap = (6 + pick(7)) * STEP_MINUTES
        const duration = gap + (1 + pick(12)) * STEP_MINUTES
        events.push(e(`c${n}-${i}`, minuteIso(startMin), minuteIso(startMin + duration)))
        startMin += gap
      }
      layouts.push(events)
    }
    for (const [n, events] of layouts.entries()) {
      const result = buildOverlapLayout(events)
      for (const a of result) {
        expect(a.width).toBeGreaterThan(0)
        expect(a.left).toBeGreaterThanOrEqual(0)
        expect(a.left + a.width).toBeLessThanOrEqual(1 + EPS)
        for (const b of result) {
          if (b.zIndex <= a.zIndex || !visuallyOverlap(a.event, b.event)) continue
          const disjoint = b.left >= a.left + a.width - EPS || b.left + b.width <= a.left + EPS
          const clearOfThird = a.left + a.width / 3 <= b.left + EPS
          // Only an event held at the width floor (at most a quarter) may reach into the left
          // third, and never into the leftmost sixth, where the title starts.
          const clearOfTitleStart = a.left + a.width / 6 <= b.left + EPS && b.width <= 1 / 4 + EPS
          expect(
            disjoint || clearOfThird || clearOfTitleStart,
            `layout ${n}: ${b.event.id} covers the title of ${a.event.id}`,
          ).toBe(true)
        }
      }
    }
  })

  it('keeps a chain of overlapping meetings inside a work block at least a quarter wide', () => {
    // Eight 60-min meetings 45 min apart: each overlaps the one before. Nesting every new group in
    // the topmost event shrank them to (2/3)^n: .667, .444, .296 ... .039.
    const CHAIN = 8
    const work = at('work', '08:00', '18:00')
    const meetings = Array.from({ length: CHAIN }, (_, i) => {
      const startMin = 8 * 60 + 45 * (i + 1)
      return e(`m${i + 1}`, minuteIso(startMin), minuteIso(startMin + 60))
    })
    const result = buildOverlapLayout([work, ...meetings])
    expectBox(result, 'work', 0, 1)
    for (const m of meetings) expect(box(result, m.id).width, m.id).toBeGreaterThanOrEqual(0.25)
    // m1 nests in work, m2 in m1, m3 in m2; m4 takes the wider free slot left of m3.
    expectBox(result, 'm1', 1 / 3, 2 / 3)
    expectBox(result, 'm2', 5 / 9, 4 / 9)
    expectBox(result, 'm3', 19 / 27, 8 / 27)
    expectBox(result, 'm4', 1 / 3, 10 / 27)
    // m5 nests in m4 and runs on past m4's right edge, which m5 does not overlap.
    expectBox(result, 'm5', 37 / 81, 44 / 81)
  })

  it('keeps a late overlay a quarter wide where the left-third rule leaves 2/9', () => {
    const result = buildOverlapLayout([
      at('work', '08:30', '17:00'),
      at('m3', '14:00', '15:30'),
      at('m4', '14:10', '15:00'),
      at('m5', '14:50', '15:20'),
      at('q3', '15:10', '15:15'),
    ])
    expectBox(result, 'm3', 1 / 3, 1 / 3)
    expectBox(result, 'm4', 2 / 3, 1 / 3)
    // Four spans at 14:50: a quarter, past m4's leftmost sixth.
    expectBox(result, 'm5', 3 / 4, 1 / 4)
    // Past m3's left third, up to m5: wide enough without relaxing.
    expectBox(result, 'q3', 4 / 9, 3 / 4 - 4 / 9)
  })

  it('holds a staircase of five overlapping events at a fifth, not 16/81', () => {
    const result = buildOverlapLayout([
      at('a', '08:00', '12:00'),
      at('b', '08:40', '12:00'),
      at('c', '09:20', '12:00'),
      at('d', '10:00', '12:00'),
      at('e', '10:40', '12:00'),
    ])
    expectBox(result, 'd', 19 / 27, 8 / 27)
    expectBox(result, 'e', 4 / 5, 1 / 5)
  })

  it('widens a two-column group left to a quarter per column, clear of the title start', () => {
    const result = buildOverlapLayout([
      at('work', '08:30', '17:00'),
      at('a', '15:15', '15:45'),
      at('b', '15:30', '16:30'),
      at('c', '15:45', '16:15'),
      at('d', '16:00', '16:05'),
    ])
    expectBox(result, 'a', 1 / 3, 1 / 3)
    expectBox(result, 'b', 2 / 3, 1 / 3)
    // [1/3, 2/3] gives 1/6 a column; past work's leftmost sixth there is room for two quarters.
    expectBox(result, 'c', 1 / 6, 1 / 4)
    expectBox(result, 'd', 5 / 12, 1 / 4)
  })

  it(
    'keeps every event of a fuzzed workday at the width floor',
    () => {
      for (const events of fuzzedWorkdays()) {
        const result = buildOverlapLayout(events)
        for (const r of result) {
          const floor = 1 / Math.max(MAX_SPANS_AT_QUARTER, peakOverlap(events, r.event))
          expect(r.width, `${r.event.id} of ${events.map((x) => x.start).join()}`).toBeGreaterThan(
            floor - EPS,
          )
        }
      }
    },
    FUZZ_TIMEOUT_MS,
  )

  it(
    'draws fewer slivers and sub-quarter events on fuzzed workdays than the column layout',
    () => {
      let slivers = 0
      let columnSlivers = 0
      let narrow = 0
      let columnNarrow = 0
      let narrowDays = 0
      let columnNarrowDays = 0
      // Many widths are exactly a fifth or a quarter, computed by subtraction: compare past float noise.
      const under = (limit: number) => (w: number) => w < limit - EPS
      for (const events of fuzzedWorkdays()) {
        const widths = buildOverlapLayout(events).map((r) => r.width)
        const columnWidths = columnLayoutWidths(events)
        slivers += widths.filter(under(SLIVER)).length
        columnSlivers += columnWidths.filter(under(SLIVER)).length
        narrow += widths.filter(under(QUARTER)).length
        columnNarrow += columnWidths.filter(under(QUARTER)).length
        if (widths.some(under(QUARTER))) narrowDays++
        if (columnWidths.some(under(QUARTER))) columnNarrowDays++
      }
      expect(slivers).toBeLessThan(columnSlivers)
      expect(narrow).toBeLessThan(columnNarrow)
      // A day with five spans overlapping at once has a fifth-wide event in either layout.
      expect(narrowDays).toBeLessThanOrEqual(columnNarrowDays)
    },
    FUZZ_TIMEOUT_MS,
  )

  it('takes the free space beside a narrower event it overlaps', () => {
    // a and b share columns; c starts after b has ended, so only a's left third binds it.
    const result = buildOverlapLayout([
      at('a', '09:00', '11:00'),
      at('b', '09:15', '09:45'),
      at('c', '09:50', '10:30'),
    ])
    expectBox(result, 'a', 0, 1 / 2)
    expectBox(result, 'b', 1 / 2, 1 / 2)
    expectBox(result, 'c', 1 / 6, 5 / 6)
  })

  it('lays out the same boxes whatever order the events arrive in', () => {
    // Ties on start and on the 15-min visual span (07:00-07:05 and 07:00-07:10 both draw to
    // 07:15), and two events with identical times, resolve by raw end and then id.
    const events = [
      at('a', '07:00', '07:05'),
      at('b', '07:00', '07:10'),
      at('c', '07:00', '07:10'),
      at('d', '07:00', '08:00'),
      at('e', '07:40', '08:30'),
      at('f', '07:40', '08:30'),
    ]
    const boxesById = (input: readonly TestEvent[]): Record<string, readonly number[]> =>
      Object.fromEntries(
        buildOverlapLayout(input).map((r) => [r.event.id, [r.left, r.width, r.zIndex]]),
      )
    const expected = boxesById(events)
    const random = mulberry32(78)
    const PERMUTATIONS = 50
    for (let n = 0; n < PERMUTATIONS; n++) {
      const shuffled = [...events]
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!]
      }
      expect(boxesById(shuffled), shuffled.map((x) => x.id).join()).toEqual(expected)
    }
    expect(boxesById([...events].reverse())).toEqual(expected)
  })

  it('puts longer events first on a tied start, so the shorter sits on top', () => {
    const result = buildOverlapLayout([at('short', '09:00', '09:30'), at('long', '09:00', '11:00')])
    expectBox(result, 'long', 0, 1 / 2)
    expectBox(result, 'short', 1 / 2, 1 / 2)
    expect(box(result, 'short').zIndex).toBeGreaterThan(box(result, 'long').zIndex)
  })

  it('z-orders by start time, later starts on top', () => {
    const result = buildOverlapLayout([
      at('water', '10:00', '10:05'),
      at('work', '08:30', '17:00'),
      at('sync', '13:30', '14:30'),
    ])
    expect(box(result, 'work').zIndex).toBe(1)
    expect(box(result, 'water').zIndex).toBe(2)
    expect(box(result, 'sync').zIndex).toBe(3)
  })

  describe('overlays (#287)', () => {
    it('flags an event drawn over a longer one; the host and a lone event are not', () => {
      const result = buildOverlapLayout([
        at('work', '08:30', '17:00'),
        at('water', '10:00', '10:15'),
        at('sync', '13:30', '14:30'),
      ])
      expect(box(result, 'work').overlays).toBe(false)
      expect(box(result, 'water').overlays).toBe(true)
      expect(box(result, 'sync').overlays).toBe(true)
      expect(buildOverlapLayout([at('solo', '09:00', '10:00')])[0]!.overlays).toBe(false)
    })

    it('side-by-side columns of one group do not overlay each other', () => {
      const result = buildOverlapLayout([
        at('a', '09:00', '10:00'),
        at('b', '09:10', '10:00'),
        at('c', '09:20', '10:00'),
      ])
      for (const id of ['a', 'b', 'c']) expect(box(result, id).overlays, id).toBe(false)
    })

    it('flags a later event drawn over the right part of a split group', () => {
      const result = buildOverlapLayout([
        at('a', '09:00', '11:00'),
        at('b', '09:15', '09:45'),
        at('c', '09:50', '10:30'),
      ])
      expect(box(result, 'a').overlays).toBe(false)
      expect(box(result, 'b').overlays).toBe(false)
      expect(box(result, 'c').overlays).toBe(true)
    })

    it('never counts an event that has already ended, or one beside it, as covered', () => {
      // b ends as c starts: same full-width box, no shared instant.
      const result = buildOverlapLayout([at('b', '09:00', '10:00'), at('c', '10:00', '11:00')])
      expect(box(result, 'b').overlays).toBe(false)
      expect(box(result, 'c').overlays).toBe(false)
    })
  })

  it('keeps the input event objects', () => {
    const work = at('work', '08:30', '17:00')
    const [first] = buildOverlapLayout([work])
    expect(first?.event).toBe(work)
  })
})

// #284: the grid draws chips on local wall-clock minutes (`getEventStyle`), so on a DST day the
// layout must measure on that same scale, not on real instants. Every test pins `process.env.TZ`.
describe('buildOverlapLayout — DST days, wall-clock spans (#284)', () => {
  const ORIGINAL_TZ = process.env['TZ']

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env['TZ']
    } else {
      process.env['TZ'] = ORIGINAL_TZ
    }
  })

  it('sets two events in the repeated 1 AM hour of a fall-back day side by side', () => {
    process.env['TZ'] = 'America/New_York'
    // Sun 1 Nov 2026: 2 AM EDT falls back to 1 AM EST. 1:00-1:30 EDT and 1:15-1:45 EST start
    // 75 real minutes apart and never meet, but are drawn 1:00-1:30 and 1:15-1:45, overlapping.
    const result = buildOverlapLayout([
      e('edt', '2026-11-01T01:00:00-04:00', '2026-11-01T01:30:00-04:00'),
      e('est', '2026-11-01T01:15:00-05:00', '2026-11-01T01:45:00-05:00'),
    ])
    expectBox(result, 'edt', 0, 1 / 2)
    expectBox(result, 'est', 1 / 2, 1 / 2)
  })

  it('keeps events apart on a fall-back day when their drawn spans do not overlap', () => {
    process.env['TZ'] = 'America/New_York'
    // 12:30 EDT-1:30 EST runs two real hours, through 1:45 EDT, but is drawn 12:30-1:30. 1:45
    // EDT-2:00 EDT ends at 1:00 EST on the wall clock, so the 15-minute minimum draws it
    // 1:45-2:00, below the first.
    const result = buildOverlapLayout([
      e('long', '2026-11-01T00:30:00-04:00', '2026-11-01T01:30:00-05:00'),
      e('after', '2026-11-01T01:45:00-04:00', '2026-11-01T02:00:00-04:00'),
    ])
    expectBox(result, 'long', 0, 1)
    expectBox(result, 'after', 0, 1)
  })

  it('measures the group window in wall-clock minutes on a spring-forward day', () => {
    process.env['TZ'] = 'America/New_York'
    // Sun 8 Mar 2026: 2 AM EST springs forward to 3 AM EDT. 3:00 EDT is 15 real minutes after
    // 1:45 EST but drawn 75 minutes below it, so it nests inside rather than sharing columns.
    const result = buildOverlapLayout([
      e('across', '2026-03-08T01:45:00-05:00', '2026-03-08T03:15:00-04:00'),
      e('after', '2026-03-08T03:00:00-04:00', '2026-03-08T03:30:00-04:00'),
    ])
    expectBox(result, 'across', 0, 1)
    expectBox(result, 'after', 1 / 3, 2 / 3)
  })
})

describe('minutesOfDay / wallClockSpan (#299)', () => {
  const ORIGINAL_TZ = process.env['TZ']

  afterEach(() => {
    if (ORIGINAL_TZ === undefined) {
      delete process.env['TZ']
    } else {
      process.env['TZ'] = ORIGINAL_TZ
    }
  })

  it('reads minutes since local midnight, not UTC', () => {
    process.env['TZ'] = 'Asia/Kolkata'
    // 04:00Z is 09:30 in Kolkata (UTC+5:30).
    expect(minutesOfDay(new Date('2026-06-13T04:00:00Z'))).toBe(570)
  })

  it('spans the start day in local wall-clock minutes', () => {
    process.env['TZ'] = 'Asia/Kolkata'
    const span = wallClockSpan(new Date('2026-06-13T04:00:00Z'), new Date('2026-06-13T05:45:00Z'))
    expect(span).toEqual({ start: 570, end: 675 })
  })

  it('reads an end on a later local day as 24:00, by local day not UTC day', () => {
    process.env['TZ'] = 'America/New_York'
    // 23:00 EDT Jun 13 to 01:00 EDT Jun 14 is 03:00Z-05:00Z, the same UTC day.
    const span = wallClockSpan(new Date('2026-06-14T03:00:00Z'), new Date('2026-06-14T05:00:00Z'))
    expect(span).toEqual({ start: 23 * 60, end: 24 * 60 })
  })

  it('measures wall-clock minutes across a DST day', () => {
    process.env['TZ'] = 'America/New_York'
    // 2026-03-08 spring forward: 01:30 EST to 03:30 EDT is one real hour, two on the grid.
    const span = wallClockSpan(new Date(2026, 2, 8, 1, 30), new Date(2026, 2, 8, 3, 30))
    expect(span).toEqual({ start: 90, end: 210 })
  })

  it('gives NaN for an unparseable end', () => {
    const span = wallClockSpan(new Date(2026, 5, 13, 9, 0), new Date('nope'))
    expect(span.start).toBe(540)
    expect(span.end).toBeNaN()
  })
})

// #338: a fixed hour window clips what the grid draws, and layout measures overlap on the clip.
describe('drawnSpan', () => {
  const WINDOW = { start: 9 * 60, end: 17 * 60 }
  const at = (h: number, m = 0): Date => new Date(2026, 4, 4, h, m)

  it('draws an event inside the window at its own span, uncut', () => {
    expect(drawnSpan(at(10), at(11), WINDOW)).toEqual({
      start: 600,
      end: 660,
      cutStart: false,
      cutEnd: false,
    })
  })

  it('clips an event crossing the window start and marks its start cut', () => {
    expect(drawnSpan(at(7, 30), at(10), WINDOW)).toEqual({
      start: 540,
      end: 600,
      cutStart: true,
      cutEnd: false,
    })
  })

  it('clips an event crossing the window end and marks its end cut', () => {
    expect(drawnSpan(at(16), at(18, 30), WINDOW)).toEqual({
      start: 960,
      end: 1020,
      cutStart: false,
      cutEnd: true,
    })
  })

  it('a short clip at the window end keeps its 15-minute minimum inside the window', () => {
    expect(drawnSpan(at(16, 55), at(18), WINDOW)).toEqual({
      start: 1020 - MIN_VISUAL_MINUTES,
      end: 1020,
      cutStart: false,
      cutEnd: true,
    })
  })

  it('a short clip at the window start grows down from it', () => {
    expect(drawnSpan(at(8), at(9, 5), WINDOW)).toEqual({
      start: 540,
      end: 540 + MIN_VISUAL_MINUTES,
      cutStart: true,
      cutEnd: false,
    })
  })

  it('is null for an event wholly outside the window, edges included', () => {
    expect(drawnSpan(at(6), at(7), WINDOW)).toBeNull()
    expect(drawnSpan(at(8), at(9), WINDOW)).toBeNull()
    expect(drawnSpan(at(17), at(18), WINDOW)).toBeNull()
    expect(drawnSpan(at(19), at(20), WINDOW)).toBeNull()
  })

  it('keeps a zero-length event at the window start', () => {
    expect(drawnSpan(at(9), at(9), WINDOW)).toEqual({
      start: 540,
      end: 540 + MIN_VISUAL_MINUTES,
      cutStart: false,
      cutEnd: false,
    })
  })

  it('without a window draws the whole day as before: 24:00 caps, nothing is cut', () => {
    expect(drawnSpan(at(23, 50), at(23, 55))).toEqual({
      start: MINUTES_PER_DAY - MIN_VISUAL_MINUTES,
      end: MINUTES_PER_DAY,
      cutStart: false,
      cutEnd: false,
    })
    expect(drawnSpan(at(21), new Date(2026, 4, 5, 2))).toEqual({
      start: 21 * 60,
      end: MINUTES_PER_DAY,
      cutStart: false,
      cutEnd: false,
    })
  })
})

describe('buildOverlapLayout with a title-fit minimum width (#362)', () => {
  // A 390px phone: the 7-day grid is 310px, a 3rem gutter, so a column is about 37px.
  const PHONE_MIN_WIDTH = 28 / 37
  // A 640px grid: (640 - 48) / 7 is about 84.6px a column.
  const WIDE_MIN_WIDTH = 28 / 84.6
  const pair = [at('run', '09:00', '10:00'), at('gym', '09:00', '10:00')]

  it('cascades a same-start pair whose halves would be under the minimum', () => {
    const result = buildOverlapLayout(pair, undefined, PHONE_MIN_WIDTH)
    // Equal spans break the tie on id: "gym" first, full width; "run" overlays it, as wide as
    // the minimum, at the right of the column and clear of gym's title start.
    expectBox(result, 'gym', 0, 1)
    expectBox(result, 'run', 1 - PHONE_MIN_WIDTH, PHONE_MIN_WIDTH)
    expect(box(result, 'gym').overlays).toBe(false)
    expect(box(result, 'run').overlays).toBe(true)
    expect(box(result, 'run').zIndex).toBeGreaterThan(box(result, 'gym').zIndex)
  })

  it('indents the overlay past the left third where the minimum leaves room for that', () => {
    // Halves (0.5) are under 0.6, so the pair cascades; 2/3 clear of the third still fits 0.6.
    const result = buildOverlapLayout(pair, undefined, 0.6)
    expectBox(result, 'gym', 0, 1)
    expectBox(result, 'run', 1 / 3, 2 / 3)
  })

  it('keeps the halves split where the column is wide enough', () => {
    const result = buildOverlapLayout(pair, undefined, WIDE_MIN_WIDTH)
    expectBox(result, 'gym', 0, 1 / 2)
    expectBox(result, 'run', 1 / 2, 1 / 2)
  })

  it('lays out as without a minimum when the minimum is under the quarter floor', () => {
    const events = [
      at('work', '08:30', '17:00'),
      at('a', '09:00', '10:00'),
      at('b', '09:05', '10:00'),
      at('c', '09:45', '11:00'),
    ]
    expect(buildOverlapLayout(events, undefined, 0.1)).toEqual(buildOverlapLayout(events))
  })

  it('never covers the title start, even when the minimum is wider than the room beside it', () => {
    const result = buildOverlapLayout(pair, undefined, 0.9)
    expectBox(result, 'gym', 0, 1)
    expectBox(result, 'run', 1 / 6, 5 / 6)
  })

  it('caps a minimum over the whole column at the whole column', () => {
    const result = buildOverlapLayout([at('solo', '09:00', '10:00')], undefined, 2)
    expectBox(result, 'solo', 0, 1)
  })
})

describe('buildOverlapLayout in a fixed window (#338)', () => {
  const WINDOW = { start: 9 * 60, end: 17 * 60 }

  it('leaves out events wholly outside the window', () => {
    const layout = buildOverlapLayout(
      [
        e('before', '2026-05-04T06:00:00', '2026-05-04T07:00:00'),
        e('in', '2026-05-04T10:00:00', '2026-05-04T11:00:00'),
        e('after', '2026-05-04T18:00:00', '2026-05-04T19:00:00'),
      ],
      WINDOW,
    )
    expect(layout.map((p) => p.event.id)).toEqual(['in'])
  })

  it('measures overlap on the clipped spans', () => {
    // Clipped, the long event starts at 9:00, under 30 minutes before the 9:10 one: they share
    // columns. Unclipped it would start at 6:00 and the 9:10 one would overlay it instead.
    const events = [
      e('long', '2026-05-04T06:00:00', '2026-05-04T10:00:00'),
      e('short', '2026-05-04T09:10:00', '2026-05-04T09:40:00'),
    ]
    const clipped = buildOverlapLayout(events, WINDOW)
    expect(clipped.map((p) => [p.event.id, p.left, p.width])).toEqual([
      ['long', 0, 0.5],
      ['short', 0.5, 0.5],
    ])
    expect(buildOverlapLayout(events).find((p) => p.event.id === 'long')!.width).toBe(1)
  })
})
