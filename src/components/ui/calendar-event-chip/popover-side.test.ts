import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MIN_POPOVER_ROOM_PX,
  POPOVER_COLLISION_PADDING_PX,
  popoverPlacementFor,
} from './popover-side'

/*
 * #206: a popover opens beside its trigger where either side has room for its width plus the
 * collision padding (Radix flips `right` to `left`), else below it. #445: a trigger with no room
 * above or below it either (taller than the viewport leaves) gets the popover pulled up over it,
 * to the top of its visible part. Shared by the event chip's popover and the #430 continuation
 * list.
 */

const WIDTH = 256
const NEEDED = WIDTH + POPOVER_COLLISION_PADDING_PX
const OFFSET = 4
const VH = 844

function trigger(left: number, right: number, top = 0, bottom = 0): HTMLElement {
  const el = document.createElement('button')
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    x: left,
    y: top,
    left,
    right,
    top,
    bottom,
    width: right - left,
    height: bottom - top,
    toJSON: () => ({}),
  })
  return el
}

/** A narrow phone trigger (no room beside it) spanning `top`..`bottom`. */
function phoneTrigger(top: number, bottom: number): HTMLElement {
  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(VH)
  return trigger(178, 198, top, bottom)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('popoverPlacementFor: side', () => {
  it('opens right where the right side has room', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1280)
    expect(popoverPlacementFor(trigger(100, 120), WIDTH, OFFSET)).toEqual({
      side: 'right',
      sideOffset: OFFSET,
    })
  })

  it('opens right (for Radix to flip left) where only the left side has room', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    expect(popoverPlacementFor(trigger(NEEDED, NEEDED + 20), WIDTH, OFFSET).side).toBe('right')
  })

  it('opens right where the right side has exactly the room', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    expect(popoverPlacementFor(trigger(0, 390 - NEEDED), WIDTH, OFFSET).side).toBe('right')
  })

  it('opens below where neither side has room', () => {
    expect(popoverPlacementFor(phoneTrigger(100, 120), WIDTH, OFFSET)).toEqual({
      side: 'bottom',
      sideOffset: OFFSET,
    })
  })

  it('reads the width it is given', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(390)
    expect(popoverPlacementFor(trigger(100, 120), 100, OFFSET).side).toBe('right')
    expect(popoverPlacementFor(trigger(100, 120), 288, OFFSET).side).toBe('bottom')
  })

  it('keeps the offset beside a window-tall trigger (#445 is below only)', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1280)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(VH)
    expect(popoverPlacementFor(trigger(100, 120, -500, 2000), WIDTH, OFFSET)).toEqual({
      side: 'right',
      sideOffset: OFFSET,
    })
  })
})

describe('popoverPlacementFor: below a tall trigger (#445)', () => {
  // The room a side needs: the popover's least height, its offset and the collision padding.
  const ROOM = MIN_POPOVER_ROOM_PX + OFFSET + POPOVER_COLLISION_PADDING_PX

  it('keeps the offset where below has the room', () => {
    expect(popoverPlacementFor(phoneTrigger(0, VH - ROOM), WIDTH, OFFSET).sideOffset).toBe(OFFSET)
  })

  it('keeps the offset where above has the room (Radix flips it up)', () => {
    expect(popoverPlacementFor(phoneTrigger(ROOM, VH), WIDTH, OFFSET).sideOffset).toBe(OFFSET)
  })

  it('opens over the trigger, at its visible top, where neither has the room', () => {
    // Pulled up from the trigger's bottom (VH - 10) to its top (100).
    expect(popoverPlacementFor(phoneTrigger(100, VH - 10), WIDTH, OFFSET)).toEqual({
      side: 'bottom',
      sideOffset: 100 - (VH - 10),
    })
  })

  it('opens at the collision padding where the trigger starts above the viewport', () => {
    expect(popoverPlacementFor(phoneTrigger(-300, 1200), WIDTH, OFFSET).sideOffset).toBe(
      POPOVER_COLLISION_PADDING_PX - 1200,
    )
  })

  it('opens over the trigger where each side is one px short of the room', () => {
    expect(
      popoverPlacementFor(phoneTrigger(ROOM - 1, VH - ROOM + 1), WIDTH, OFFSET).sideOffset,
    ).toBe(ROOM - 1 - (VH - ROOM + 1))
  })
})
