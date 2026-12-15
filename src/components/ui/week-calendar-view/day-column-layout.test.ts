import { describe, expect, it } from 'vitest'
import {
  CONTINUATION_CAP,
  CONTINUATION_SHARE,
  CONTINUATION_SUMMARY_AT,
  CONTINUATION_SUMMARY_AT_PHONE,
  layoutDayColumn,
  summarizesContinuations,
} from './day-column-layout'
import { buildOverlapLayout } from './overlap'

// #381: a multi-day event's middle-day continuation is a strip on the column's left; the day's
// other timed events lay out beside it, so the rest of the column stays free.

interface TestEvent {
  readonly id: string
  readonly start: string
  readonly end: string
}

const DAY = '2026-05-05'
const at = (id: string, from: string, to: string): TestEvent => ({
  id,
  start: `${DAY}T${from}:00`,
  end: `${DAY}T${to}:00`,
})
/** A middle-day piece: local midnight to the next local midnight. */
const strip = (id: string): TestEvent => ({
  id,
  start: `${DAY}T00:00:00`,
  end: '2026-05-06T00:00:00',
})
const isStrip = (event: TestEvent): boolean => event.id.startsWith('strip')
const EPS = 1e-9

describe('layoutDayColumn (#381)', () => {
  it('lays out a day without continuations exactly as buildOverlapLayout', () => {
    const events = [at('a', '09:00', '10:00'), at('b', '09:10', '09:40'), at('c', '13:00', '14:00')]
    expect(layoutDayColumn(events, isStrip)).toEqual(buildOverlapLayout(events))
    const window = { start: 9 * 60, end: 17 * 60 }
    expect(layoutDayColumn(events, isStrip, window, 0.3)).toEqual(
      buildOverlapLayout(events, window, 0.3),
    )
  })

  it('holds a lone continuation to the left quarter, under nothing', () => {
    const [only] = layoutDayColumn([strip('strip-1')], isStrip)
    expect(CONTINUATION_SHARE).toBe(1 / 4)
    expect(only).toEqual({
      event: strip('strip-1'),
      left: 0,
      width: CONTINUATION_SHARE,
      zIndex: 1,
      overlays: false,
    })
  })

  it("draws the day's timed events beside the strip, in the rest of the column", () => {
    const layout = layoutDayColumn([at('lunch', '12:00', '13:00'), strip('strip-1')], isStrip)
    const lunch = layout.find((p) => p.event.id === 'lunch')!
    expect(lunch.left).toBeCloseTo(CONTINUATION_SHARE, 9)
    expect(lunch.width).toBeCloseTo(1 - CONTINUATION_SHARE, 9)
    expect(lunch.overlays).toBe(false)
    expect(lunch.zIndex).toBe(2)
  })

  it("keeps the day's own overlap layout, scaled into the rest of the column", () => {
    const others = [
      at('long', '09:00', '12:00'),
      at('inside', '10:00', '11:00'),
      at('pairA', '14:00', '15:00'),
      at('pairB', '14:00', '15:00'),
    ]
    const rest = 1 - CONTINUATION_SHARE
    const layout = layoutDayColumn([strip('strip-1'), ...others], isStrip)
    const alone = buildOverlapLayout(others)
    for (const p of alone) {
      const q = layout.find((x) => x.event.id === p.event.id)!
      expect(q.left).toBeCloseTo(CONTINUATION_SHARE + p.left * rest, 9)
      expect(q.width).toBeCloseTo(p.width * rest, 9)
      expect(q.zIndex).toBe(p.zIndex + 1)
      expect(q.overlays).toBe(p.overlays)
    }
  })

  it('never lets another event cover any of the strip, its title start included', () => {
    const layout = layoutDayColumn(
      [
        strip('strip-1'),
        at('a', '00:00', '23:59'),
        at('b', '00:00', '01:00'),
        at('c', '00:05', '00:20'),
        at('d', '08:00', '09:00'),
        at('e', '08:00', '09:00'),
        at('f', '08:00', '09:00'),
        at('g', '08:00', '09:00'),
        at('h', '08:00', '09:00'),
      ],
      isStrip,
    )
    for (const p of layout) {
      if (isStrip(p.event)) continue
      expect(p.left).toBeGreaterThanOrEqual(CONTINUATION_SHARE - EPS)
      expect(p.left + p.width).toBeLessThanOrEqual(1 + EPS)
    }
  })

  it('splits the strip lane among several continuations, the rest still free', () => {
    const layout = layoutDayColumn(
      [strip('strip-b'), at('x', '10:00', '11:00'), strip('strip-a')],
      isStrip,
    )
    const half = CONTINUATION_SHARE / 2
    expect(
      layout.filter((p) => isStrip(p.event)).map((p) => [p.event.id, p.left, p.width]),
    ).toEqual([
      ['strip-a', 0, half],
      ['strip-b', half, half],
    ])
    const x = layout.find((p) => p.event.id === 'x')!
    expect(x.left).toBeCloseTo(CONTINUATION_SHARE, 9)
    expect(x.zIndex).toBe(3)
  })

  it('scales the title-fit floor to the narrower rest of the column', () => {
    // A 0.45 floor (of the column) splits two same-start events side by side in a whole column,
    // but is 0.6 of the remaining three quarters: there they cascade.
    const pair = [at('p', '09:00', '10:00'), at('q', '09:00', '10:00')]
    const layout = layoutDayColumn([strip('strip-1'), ...pair], isStrip, undefined, 0.45)
    const rest = 1 - CONTINUATION_SHARE
    const alone = buildOverlapLayout(pair, undefined, 0.45 / rest)
    expect(alone.map((p) => p.width)).toEqual([1, expect.any(Number)])
    for (const p of alone) {
      const q = layout.find((x) => x.event.id === p.event.id)!
      expect(q.left).toBeCloseTo(CONTINUATION_SHARE + p.left * rest, 9)
      expect(q.width).toBeCloseTo(p.width * rest, 9)
    }
  })

  describe('strip floor and cap (#423)', () => {
    const three = [strip('strip-c'), strip('strip-a'), strip('strip-b')]
    const strips = (layout: ReturnType<typeof layoutDayColumn<TestEvent>>) =>
      layout.filter((p) => isStrip(p.event))

    it('keeps the quarter for one or two strips whose floor fits in it', () => {
      for (const n of [1, 2]) {
        const layout = layoutDayColumn(three.slice(0, n), isStrip, undefined, 0, 0.1)
        const lane = strips(layout).reduce((sum, p) => sum + p.width, 0)
        expect(lane).toBeCloseTo(CONTINUATION_SHARE, 9)
      }
    })

    it('grows the lane to hold each strip at its floor, past the quarter', () => {
      const floor = 0.12
      const layout = layoutDayColumn(
        [...three, at('x', '10:00', '11:00')],
        isStrip,
        undefined,
        0,
        floor,
      )
      const placed = strips(layout)
      expect(placed.map((p) => p.event.id)).toEqual(['strip-a', 'strip-b', 'strip-c'])
      placed.forEach((p, i) => {
        expect(p.left).toBeCloseTo(i * floor, 9)
        expect(p.width).toBeCloseTo(floor, 9)
        expect(p.zIndex).toBe(i + 1)
      })
      const x = layout.find((p) => p.event.id === 'x')!
      expect(x.left).toBeCloseTo(3 * floor, 9)
      expect(x.width).toBeCloseTo(1 - 3 * floor, 9)
      expect(x.zIndex).toBe(4)
    })

    it('caps the lane at half the column, each strip keeping its own even slice', () => {
      // A 60px column and a 12px floor: three strips need 36px, more than half of it.
      const floor = 12 / 60
      const layout = layoutDayColumn(
        [...three, at('x', '10:00', '11:00')],
        isStrip,
        undefined,
        0,
        floor,
      )
      expect(CONTINUATION_CAP).toBe(1 / 2)
      const placed = strips(layout)
      const slice = CONTINUATION_CAP / 3
      placed.forEach((p, i) => {
        expect(p.left).toBeCloseTo(i * slice, 9)
        expect(p.width).toBeCloseTo(slice, 9)
      })
      // No strip covers another: each one's own slice ends where the next begins.
      for (let i = 1; i < placed.length; i++) {
        expect(placed[i]!.left).toBeGreaterThanOrEqual(
          placed[i - 1]!.left + placed[i - 1]!.width - EPS,
        )
      }
      const x = layout.find((p) => p.event.id === 'x')!
      expect(x.left).toBeCloseTo(CONTINUATION_CAP, 9)
      expect(x.width).toBeCloseTo(1 - CONTINUATION_CAP, 9)
    })

    it('scales the title-fit floor to the rest the grown lane leaves', () => {
      // Three strips at 0.2 want 0.6 of the column: held to the half.
      const floor = 0.2
      const pair = [at('p', '09:00', '10:00'), at('q', '09:00', '10:00')]
      const layout = layoutDayColumn([...three, ...pair], isStrip, undefined, 0.3, floor)
      const rest = 1 - CONTINUATION_CAP
      const alone = buildOverlapLayout(pair, undefined, 0.3 / rest)
      for (const p of alone) {
        const q = layout.find((x) => x.event.id === p.event.id)!
        expect(q.left).toBeCloseTo(CONTINUATION_CAP + p.left * rest, 9)
        expect(q.width).toBeCloseTo(p.width * rest, 9)
      }
    })
  })

  describe('one summary lane past three strips (#430)', () => {
    const many = (n: number): TestEvent[] =>
      Array.from({ length: n }, (_, i) => strip(`strip-${String.fromCharCode(106 - i)}`))
    const strips = (layout: ReturnType<typeof layoutDayColumn<TestEvent>>) =>
      layout.filter((p) => isStrip(p.event))

    it('summarizes from four strips on', () => {
      expect(CONTINUATION_SUMMARY_AT).toBe(4)
    })

    it('draws every strip of four or more in one lane a lone strip gets: the quarter', () => {
      for (const n of [4, 5, 10]) {
        // A strip floor that would grow a split lane to the half: the summary ignores it.
        const layout = layoutDayColumn(
          [...many(n), at('x', '10:00', '11:00')],
          isStrip,
          undefined,
          0,
          0.2,
        )
        const placed = strips(layout)
        expect(placed).toHaveLength(n)
        expect(placed.map((p) => p.event.id)).toEqual(placed.map((p) => p.event.id).sort())
        for (const p of placed) {
          expect(p.left).toBe(0)
          expect(p.width).toBeCloseTo(CONTINUATION_SHARE, 9)
          expect(p.zIndex).toBe(1)
          expect(p.overlays).toBe(false)
        }
        const x = layout.find((p) => p.event.id === 'x')!
        expect(x.left).toBeCloseTo(CONTINUATION_SHARE, 9)
        expect(x.width).toBeCloseTo(1 - CONTINUATION_SHARE, 9)
        expect(x.zIndex).toBe(2)
      }
    })

    it('grows the summary lane to its target floor, up to half the column', () => {
      // A 26px floor in a 90px column: past the quarter (22.5px), inside the half.
      const grown = strips(layoutDayColumn(many(5), isStrip, undefined, 0, 0, 26 / 90))
      for (const p of grown) expect(p.width).toBeCloseTo(26 / 90, 9)
      // A 44px phone column: the floor passes the half, so the half.
      const capped = strips(layoutDayColumn(many(5), isStrip, undefined, 0, 0, 26 / 44))
      for (const p of capped) expect(p.width).toBeCloseTo(CONTINUATION_CAP, 9)
    })

    it('summarizes from two strips on in a phone column, where the summary floor passes the cap (#441)', () => {
      expect(CONTINUATION_SUMMARY_AT_PHONE).toBe(2)
      // A 43px phone column: the 26px summary floor is more than half of it.
      const phone = 26 / 43
      for (const n of [2, 3]) {
        const placed = strips(layoutDayColumn(many(n), isStrip, undefined, 0, 12 / 43, phone))
        expect(placed).toHaveLength(n)
        for (const p of placed) {
          expect(p.left).toBe(0)
          expect(p.width).toBeCloseTo(CONTINUATION_CAP, 9)
          expect(p.zIndex).toBe(1)
        }
      }
      // A lone strip stays a strip.
      const [lone] = strips(layoutDayColumn(many(1), isStrip, undefined, 0, 12 / 43, phone))
      expect(lone!.width).toBeCloseTo(12 / 43, 9)
    })

    it('keeps two and three strips split where the summary floor fits in the cap', () => {
      // A 60px column: 26px is under half of it, and three 12px floors pass the half.
      const placed = strips(layoutDayColumn(many(3), isStrip, undefined, 0, 12 / 60, 26 / 60))
      placed.forEach((p, i) => {
        expect(p.left).toBeCloseTo((i * CONTINUATION_CAP) / 3, 9)
        expect(p.width).toBeCloseTo(CONTINUATION_CAP / 3, 9)
      })
    })

    it('leaves three strips to the split lane, the summary floor unused', () => {
      const placed = strips(layoutDayColumn(many(3), isStrip, undefined, 0, 0, 0.4))
      placed.forEach((p, i) => {
        expect(p.left).toBeCloseTo((i * CONTINUATION_SHARE) / 3, 9)
        expect(p.width).toBeCloseTo(CONTINUATION_SHARE / 3, 9)
      })
    })
  })

  describe('summarizesContinuations (#430, #441)', () => {
    it('summarizes from four on in any column', () => {
      expect(summarizesContinuations(3)).toBe(false)
      expect(summarizesContinuations(4)).toBe(true)
      expect(summarizesContinuations(3, 0.4)).toBe(false)
      expect(summarizesContinuations(4, 0.4)).toBe(true)
    })

    it('summarizes from two on where the summary floor passes the cap', () => {
      expect(summarizesContinuations(1, 0.6)).toBe(false)
      expect(summarizesContinuations(2, 0.6)).toBe(true)
      expect(summarizesContinuations(3, 0.6)).toBe(true)
      // At the cap the summary still fits: not a phone column.
      expect(summarizesContinuations(2, CONTINUATION_CAP)).toBe(false)
    })
  })

  it('draws a continuation through a fixed window, which it always reaches', () => {
    const window = { start: 9 * 60, end: 17 * 60 }
    const layout = layoutDayColumn(
      [strip('strip-1'), at('early', '06:00', '07:00')],
      isStrip,
      window,
    )
    expect(layout.map((p) => p.event.id)).toEqual(['strip-1'])
  })
})
