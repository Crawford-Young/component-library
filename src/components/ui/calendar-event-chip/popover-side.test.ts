import { afterEach, describe, expect, it, vi } from 'vitest'
import { POPOVER_COLLISION_PADDING_PX, popoverSideFor } from './popover-side'

/*
 * #206: a popover opens beside its trigger where either side has room for its width plus the
 * collision padding (Radix flips `right` to `left`), else below it. Shared by the event chip's
 * popover and the #430 continuation list.
 */

const WIDTH = 256
const NEEDED = WIDTH + POPOVER_COLLISION_PADDING_PX

function trigger(left: number, right: number): HTMLElement {
  const el = document.createElement('button')
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    x: left,
    y: 0,
    left,
    right,
    top: 0,
    bottom: 0,
    width: right - left,
    height: 0,
    toJSON: () => ({}),
  })
  return el
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('popoverSideFor', () => {
  it('opens right where the right side has room', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1280)
    expect(popoverSideFor(trigger(100, 120), WIDTH)).toBe('right')
  })

  it('opens right (for Radix to flip left) where only the left side has room', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    expect(popoverSideFor(trigger(NEEDED, NEEDED + 20), WIDTH)).toBe('right')
  })

  it('opens right where the right side has exactly the room', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    expect(popoverSideFor(trigger(0, 390 - NEEDED), WIDTH)).toBe('right')
  })

  it('opens below where neither side has room', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    expect(popoverSideFor(trigger(178, 198), WIDTH)).toBe('bottom')
  })

  it('reads the width it is given', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    expect(popoverSideFor(trigger(100, 120), 100)).toBe('right')
    expect(popoverSideFor(trigger(100, 120), 288)).toBe('bottom')
  })
})
