import { describe, expect, it } from 'vitest'
import {
  CONTINUATION_CAP,
  CONTINUATION_SHARE,
  CONTINUATION_SUMMARY_AT,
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

    it('scales the title-fit floor to the rest the grown lane leaves', () => {
      // Three strips at 0.15 take 0.45 of the column, inside the half.
      const floor = 0.15
      const pair = [at('p', '09:00', '10:00'), at('q', '09:00', '10:00')]
      const layout = layoutDayColumn([...three, ...pair], isStrip, undefined, 0.3, floor)
      const rest = 1 - 3 * floor
      const alone = buildOverlapLayout(pair, undefined, 0.3 / rest)
      for (const p of alone) {
        const q = layout.find((x) => x.event.id === p.event.id)!
        expect(q.left).toBeCloseTo(3 * floor + p.left * rest, 9)
        expect(q.width).toBeCloseTo(p.width * rest, 9)
      }
    })
  })

  describe('strips that pass the cap draw the summary (#465)', () => {
    /** The view's strip floor (px): a press's 24px circle clear of the next strip's. */
    const FLOOR_PX = 26
    const many = (n: number): TestEvent[] =>
      Array.from({ length: n }, (_, i) => strip(`strip-${String.fromCharCode(97 + i)}`))
    const strips = (layout: ReturnType<typeof layoutDayColumn<TestEvent>>) =>
      layout.filter((p) => isStrip(p.event))
    const layout = (n: number, columnPx: number) =>
      layoutDayColumn(
        [...many(n), at('x', '10:00', '11:00')],
        isStrip,
        undefined,
        0,
        FLOOR_PX / columnPx,
        FLOOR_PX / columnPx,
      )
    const place = (n: number, columnPx: number) => strips(layout(n, columnPx))
    const summarized = (placed: ReturnType<typeof place>) =>
      placed.every((p) => p.left === 0 && p.zIndex === 1)

    it('summarizes two and three strips in a 500px week column (about 60px)', () => {
      for (const n of [2, 3]) {
        const placed = place(n, 60)
        expect(placed).toHaveLength(n)
        expect(summarized(placed), `${n} strips`).toBe(true)
        // The summary's own floor, inside the half.
        for (const p of placed) expect(p.width).toBeCloseTo(FLOOR_PX / 60, 9)
      }
    })

    it('keeps two strips at their floor in a 104px column, and summarizes three', () => {
      const two = place(2, 104)
      expect(summarized(two)).toBe(false)
      two.forEach((p, i) => {
        expect(p.left).toBeCloseTo((i * FLOOR_PX) / 104, 9)
        expect(p.width).toBeCloseTo(FLOOR_PX / 104, 9)
      })
      expect(summarized(place(3, 104))).toBe(true)
      // One px narrower and two strips pass the half too.
      expect(summarized(place(2, 103))).toBe(true)
    })

    it('keeps two and three strips, each at least its floor, in 160px and 1280px week columns', () => {
      // A 1280px week view's day column is about 171px.
      for (const columnPx of [160, 171]) {
        for (const n of [2, 3]) {
          const placed = place(n, columnPx)
          expect(summarized(placed), `${n} strips at ${columnPx}px`).toBe(false)
          const lane = Math.max(CONTINUATION_SHARE, (n * FLOOR_PX) / columnPx)
          expect(lane).toBeLessThanOrEqual(CONTINUATION_CAP)
          placed.forEach((p, i) => {
            expect(p.left).toBeCloseTo((i * lane) / n, 9)
            expect(p.width).toBeCloseTo(lane / n, 9)
            expect(p.width * columnPx).toBeGreaterThanOrEqual(FLOOR_PX - EPS)
            expect(p.zIndex).toBe(i + 1)
          })
          const x = layout(n, columnPx).find((p) => p.event.id === 'x')!
          expect(x.left).toBeCloseTo(lane, 9)
        }
      }
    })

    it('keeps a lone strip a strip in any column, held to the half', () => {
      for (const columnPx of [43, 60, 171]) {
        const [lone] = place(1, columnPx)
        expect(lone!.zIndex).toBe(1)
        expect(lone!.width).toBeCloseTo(
          Math.min(Math.max(CONTINUATION_SHARE, FLOOR_PX / columnPx), CONTINUATION_CAP),
          9,
        )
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

    it('summarizes two and three strips in a phone column, holding the summary to the half', () => {
      // A 43px phone column: two 26px strip floors pass the half, and so does the summary's.
      const phone = 26 / 43
      for (const n of [2, 3]) {
        const placed = strips(layoutDayColumn(many(n), isStrip, undefined, 0, phone, phone))
        expect(placed).toHaveLength(n)
        for (const p of placed) {
          expect(p.left).toBe(0)
          expect(p.width).toBeCloseTo(CONTINUATION_CAP, 9)
          expect(p.zIndex).toBe(1)
        }
      }
    })

    it('leaves three strips to the split lane, the summary floor unused', () => {
      const placed = strips(layoutDayColumn(many(3), isStrip, undefined, 0, 0, 0.4))
      placed.forEach((p, i) => {
        expect(p.left).toBeCloseTo((i * CONTINUATION_SHARE) / 3, 9)
        expect(p.width).toBeCloseTo(CONTINUATION_SHARE / 3, 9)
      })
    })
  })

  describe('summarizesContinuations (#430, #465)', () => {
    it('summarizes from four on in any column, measured or not', () => {
      expect(summarizesContinuations(3)).toBe(false)
      expect(summarizesContinuations(4)).toBe(true)
      expect(summarizesContinuations(3, 0.1)).toBe(false)
      expect(summarizesContinuations(4, 0.01)).toBe(true)
    })

    it('summarizes two or three where their strip floors pass the cap', () => {
      expect(summarizesContinuations(2, 0.26)).toBe(true)
      expect(summarizesContinuations(3, 0.17)).toBe(true)
      // At the cap they still fit.
      expect(summarizesContinuations(2, CONTINUATION_CAP / 2)).toBe(false)
      expect(summarizesContinuations(3, 0.16)).toBe(false)
    })

    it('never summarizes a lone strip, however narrow its column', () => {
      expect(summarizesContinuations(1, 0.6)).toBe(false)
      expect(summarizesContinuations(1, 2)).toBe(false)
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
