import { describe, expect, it } from 'vitest'
import { hasSlot } from './has-slot'

describe('hasSlot', () => {
  it.each([undefined, null, false])('is false for %s', (node) => {
    expect(hasSlot(node)).toBe(false)
  })

  it.each([0, '', 'Text', true])('is true for %j', (node) => {
    expect(hasSlot(node)).toBe(true)
  })
})
