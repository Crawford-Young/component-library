import { describe, expect, it } from 'vitest'

// 2026-03-08 is the US spring-forward day; noon local is already on EDT (UTC-4).
const EDT_OFFSET_MINUTES = 240
const EST_OFFSET_MINUTES = 300

describe('unit suite time zone pin', () => {
  it('runs in America/New_York so DST regressions are caught (vitest.config.ts)', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/New_York')
  })

  it('observes DST: EDT in summer, EST in winter', () => {
    expect(new Date(2026, 2, 8, 12).getTimezoneOffset()).toBe(EDT_OFFSET_MINUTES)
    expect(new Date(2026, 0, 15, 12).getTimezoneOffset()).toBe(EST_OFFSET_MINUTES)
  })
})
