import { describe, expect, it } from 'vitest'
import { coversLocalDay, lastLocalDay } from './day-span'

// The unit suite runs in America/New_York (vitest.config.ts): local-day reads below are that
// zone's calendar days, and 2026-03-08 is its spring-forward day (a 23-hour local day).

const day = (y: number, m: number, d: number): Date => new Date(y, m - 1, d)

describe('lastLocalDay', () => {
  it('puts an exclusive local-midnight end on the day before', () => {
    expect(lastLocalDay(day(2026, 5, 5), day(2026, 5, 7))).toEqual(day(2026, 5, 6))
  })

  it('keeps a legacy inclusive 23:59:59 end on its own day', () => {
    expect(lastLocalDay(day(2026, 5, 4), new Date(2026, 4, 4, 23, 59, 59))).toEqual(day(2026, 5, 4))
  })

  it('keeps a mid-day end on its own day', () => {
    expect(lastLocalDay(new Date(2026, 4, 4, 22), new Date(2026, 4, 5, 2))).toEqual(day(2026, 5, 5))
  })

  it('keeps a zero-length or inverted event on its start day', () => {
    expect(lastLocalDay(day(2026, 5, 5), day(2026, 5, 5))).toEqual(day(2026, 5, 5))
    expect(lastLocalDay(new Date(2026, 4, 5, 9), day(2026, 5, 4))).toEqual(day(2026, 5, 5))
  })

  it('reads local days across a DST change, not 24-hour blocks', () => {
    // Spring-forward day ends at the next local midnight, 23 hours after its start.
    expect(lastLocalDay(day(2026, 3, 8), day(2026, 3, 9))).toEqual(day(2026, 3, 8))
    // A 71-hour span across the change still ends on the day before its local-midnight end.
    expect(lastLocalDay(day(2026, 3, 7), day(2026, 3, 10))).toEqual(day(2026, 3, 9))
    expect(coversLocalDay(day(2026, 3, 8), day(2026, 3, 9), day(2026, 3, 9))).toBe(false)
  })

  it('reads the local day of an instant written in UTC', () => {
    // 2026-05-07T04:00Z is local midnight on 7 May in New York: an exclusive end.
    expect(
      lastLocalDay(new Date('2026-05-05T04:00:00.000Z'), new Date('2026-05-07T04:00:00.000Z')),
    ).toEqual(day(2026, 5, 6))
  })
})

describe('coversLocalDay', () => {
  const start = day(2026, 5, 5)
  const end = day(2026, 5, 7)

  it('covers each local day from the start day through the last day', () => {
    expect(coversLocalDay(start, end, day(2026, 5, 5))).toBe(true)
    expect(coversLocalDay(start, end, new Date(2026, 4, 6, 15, 30))).toBe(true)
  })

  it('does not cover the day before the start or the exclusive end day', () => {
    expect(coversLocalDay(start, end, day(2026, 5, 4))).toBe(false)
    expect(coversLocalDay(start, end, day(2026, 5, 7))).toBe(false)
  })

  it('covers only the start day of a zero-length event', () => {
    expect(coversLocalDay(start, start, day(2026, 5, 5))).toBe(true)
    expect(coversLocalDay(start, start, day(2026, 5, 6))).toBe(false)
  })
})
