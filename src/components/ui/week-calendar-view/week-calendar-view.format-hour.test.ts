import { describe, expect, it } from 'vitest'
import { formatHour } from './week-calendar-view'

describe('formatHour (#376)', () => {
  it('formats hours 0-23 in 12-hour mode', () => {
    expect(formatHour(0, false)).toBe('12am')
    expect(formatHour(1, false)).toBe('1am')
    expect(formatHour(11, false)).toBe('11am')
    expect(formatHour(12, false)).toBe('12pm')
    expect(formatHour(13, false)).toBe('1pm')
    expect(formatHour(23, false)).toBe('11pm')
  })

  it('reads hour 24 as the midnight that ends the day, not noon', () => {
    expect(formatHour(24, false)).toBe('12am')
  })

  it('formats hours 0-23 in 24-hour mode', () => {
    expect(formatHour(0, true)).toBe('00:00')
    expect(formatHour(9, true)).toBe('09:00')
    expect(formatHour(23, true)).toBe('23:00')
  })

  it('reads hour 24 as end-of-day "24:00" in 24-hour mode', () => {
    expect(formatHour(24, true)).toBe('24:00')
  })
})
