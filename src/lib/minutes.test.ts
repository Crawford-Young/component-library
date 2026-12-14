import { describe, expect, it } from 'vitest'
import { MS_PER_MINUTE, MS_PER_SECOND } from './minutes'

const SECONDS_PER_MINUTE = 60

describe('minutes constants', () => {
  it('builds a minute from seconds', () => {
    expect(MS_PER_SECOND).toBe(1000)
    expect(MS_PER_MINUTE).toBe(SECONDS_PER_MINUTE * MS_PER_SECOND)
  })
})
