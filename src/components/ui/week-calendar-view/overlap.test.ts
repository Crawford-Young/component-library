import { describe, expect, it } from 'vitest'
import { buildOverlapLayout, MIN_VISUAL_MINUTES, type PositionedEvent } from './overlap'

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
    expect(result).toEqual([{ event: at('1', '09:00', '10:00'), left: 0, width: 1, zIndex: 1 }])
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
    // past code's left third (2/3 + 1/9); the equally wide [4/9, 2/3] in design loses the tie
    expectBox(result, 'water', 7 / 9, 2 / 9)
  })

  it('places a new group with no earlier overlapping event across the whole column', () => {
    const result = buildOverlapLayout([at('a', '09:00', '09:30'), at('b', '10:00', '10:30')])
    expectBox(result, 'b', 0, 1)
  })

  it('never lets a higher event cover the left third of one it overlaps (random layouts)', () => {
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
          const clearOfTitle = a.left + a.width / 3 <= b.left + EPS
          expect(
            disjoint || clearOfTitle,
            `layout ${n}: ${b.event.id} covers the left third of ${a.event.id}`,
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

  it('keeps the input event objects', () => {
    const work = at('work', '08:30', '17:00')
    const [first] = buildOverlapLayout([work])
    expect(first?.event).toBe(work)
  })
})
