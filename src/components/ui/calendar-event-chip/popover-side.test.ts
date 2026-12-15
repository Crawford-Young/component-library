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

describe('popoverPlacementFor: where the content fits whole (#449)', () => {
  // The continuation list's own height for five events, border included.
  const LIST = 176
  // A side holds the content whole with its offset and the collision padding.
  const WHOLE = LIST + OFFSET + POPOVER_COLLISION_PADDING_PX

  it('opens over a tall trigger whose sides have the least room but not the content', () => {
    // 390x844, the strip from under the day headers (176) past the viewport: above has the
    // least room (172) but not the list's; over the strip's visible part, it fits whole.
    expect(popoverPlacementFor(phoneTrigger(176, 960), WIDTH, OFFSET, LIST)).toEqual({
      side: 'bottom',
      sideOffset: 176 - 960,
    })
  })

  it('keeps the offset where below fits the content whole', () => {
    expect(popoverPlacementFor(phoneTrigger(0, VH - WHOLE), WIDTH, OFFSET, LIST)).toEqual({
      side: 'bottom',
      sideOffset: OFFSET,
    })
  })

  it('keeps the offset where above fits the content whole (Radix flips it up)', () => {
    expect(popoverPlacementFor(phoneTrigger(WHOLE, VH), WIDTH, OFFSET, LIST)).toEqual({
      side: 'bottom',
      sideOffset: OFFSET,
    })
  })

  it('opens over the trigger where each side is one px short of the content', () => {
    expect(
      popoverPlacementFor(phoneTrigger(WHOLE - 1, VH - WHOLE + 1), WIDTH, OFFSET, LIST).sideOffset,
    ).toBe(WHOLE - 1 - (VH - WHOLE + 1))
  })

  it('opens over the trigger where its visible part holds the content exactly', () => {
    // From the trigger's top (100) to the viewport's padding: 736px. Below has the least room
    // (244) but not the content, so without the overlay it would open there, cut short.
    const exact = VH - POPOVER_COLLISION_PADDING_PX - 100
    expect(popoverPlacementFor(phoneTrigger(100, 600), WIDTH, OFFSET, exact).sideOffset).toBe(
      100 - 600,
    )
    expect(popoverPlacementFor(phoneTrigger(100, 600), WIDTH, OFFSET, exact + 1).sideOffset).toBe(
      OFFSET,
    )
  })

  it('falls back to the least room where nothing fits the content whole', () => {
    const tall = VH
    // Below has the least room: the popover opens there, shorter than its content.
    expect(popoverPlacementFor(phoneTrigger(100, 300), WIDTH, OFFSET, tall)).toEqual({
      side: 'bottom',
      sideOffset: OFFSET,
    })
    // Neither side has it: over the trigger, as #445.
    expect(popoverPlacementFor(phoneTrigger(100, VH - 10), WIDTH, OFFSET, tall).sideOffset).toBe(
      100 - (VH - 10),
    )
  })

  it('still opens beside the trigger where a side has room for its width', () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1280)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(VH)
    expect(popoverPlacementFor(trigger(100, 120, 176, 960), WIDTH, OFFSET, LIST)).toEqual({
      side: 'right',
      sideOffset: OFFSET,
    })
  })
})

describe('popoverPlacementFor: inside a consumer scroll frame (#447)', () => {
  /** `trigger`'s parent: a frame from `top` to `bottom` with `overflowY`, in the document. */
  function inFrame(el: HTMLElement, top: number, bottom: number, overflowY = 'auto'): void {
    const frame = document.createElement('div')
    frame.style.overflowY = overflowY
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue({
      x: 0,
      y: top,
      left: 0,
      right: 390,
      top,
      bottom,
      width: 390,
      height: bottom - top,
      toJSON: () => ({}),
    })
    frame.append(el)
    document.body.append(frame)
  }

  afterEach(() => {
    document.body.replaceChildren()
  })

  it("opens over the trigger from the frame's top where the frame clips it above", () => {
    // A 600px frame under a 160px header, scrolled: the strip starts above the frame (7) and runs
    // past it; its visible part is the frame's 176..776, not the viewport's 8.
    const el = phoneTrigger(7, 1351)
    inFrame(el, 176, 776)
    expect(popoverPlacementFor(el, WIDTH, OFFSET)).toEqual({
      side: 'bottom',
      sideOffset: 176 - 1351,
    })
    expect(popoverPlacementFor(el, WIDTH, OFFSET, 176).sideOffset).toBe(176 - 1351)
  })

  it('takes the room below only where the frame shows the trigger down to its bottom', () => {
    // The viewport has room under the trigger (500), but the frame clips it at 400: below would
    // open past the frame, away from the visible part. Above (150) is short of the least room.
    const el = phoneTrigger(150, 500)
    inFrame(el, 100, 400)
    expect(popoverPlacementFor(el, WIDTH, OFFSET).sideOffset).toBe(150 - 500)
    // Unclipped, as without a frame: below.
    document.body.replaceChildren()
    inFrame(el, 100, 600)
    expect(popoverPlacementFor(el, WIDTH, OFFSET).sideOffset).toBe(OFFSET)
  })

  it('takes the room above only where the frame shows the trigger from its top', () => {
    // Room above in the viewport (500), short below (144), but the frame starts at 520: the
    // list Radix flips above would sit over the consumer's header, off the visible 520..700.
    const el = phoneTrigger(500, 700)
    inFrame(el, 520, 844)
    expect(popoverPlacementFor(el, WIDTH, OFFSET).sideOffset).toBe(520 - 700)
  })

  it('ignores an ancestor that does not clip', () => {
    const el = phoneTrigger(150, 500)
    inFrame(el, 100, 400, 'visible')
    expect(popoverPlacementFor(el, WIDTH, OFFSET).sideOffset).toBe(OFFSET)
  })
})

describe('popoverPlacementFor: ancestors that do not clip the trigger (#447)', () => {
  /** An ancestor of the trigger: its inline style and its box's top and bottom. */
  interface Box {
    readonly style: Partial<Record<'position' | 'display' | 'overflowY', string>>
    readonly top: number
    readonly bottom: number
  }

  /** Nests `el` in `boxes`, outermost first, in the document. */
  function nest(el: HTMLElement, ...boxes: readonly Box[]): void {
    let parent: HTMLElement = document.body
    for (const { style, top, bottom } of boxes) {
      const box = document.createElement('div')
      Object.assign(box.style, style)
      vi.spyOn(box, 'getBoundingClientRect').mockReturnValue({
        x: 0,
        y: top,
        left: 0,
        right: 390,
        top,
        bottom,
        width: 390,
        height: bottom - top,
        toJSON: () => ({}),
      })
      parent.append(box)
      parent = box
    }
    parent.append(el)
  }

  /** A 40px box that clips its overflow, as a consumer's collapsed panel might. */
  const SMALL_CLIP: Box = { style: { overflowY: 'hidden' }, top: 0, bottom: 40 }
  /** A viewport-tall scroll panel. */
  const PANEL: Box = { style: { overflowY: 'auto' }, top: 0, bottom: VH }

  afterEach(() => {
    document.body.replaceChildren()
  })

  it('stops at a fixed ancestor: a box around it does not clip what it holds', () => {
    // A short chip near the panel's top: below has the room, so it opens there.
    const el = phoneTrigger(115, 143)
    nest(el, SMALL_CLIP, { ...PANEL, style: { ...PANEL.style, position: 'fixed' } })
    expect(popoverPlacementFor(el, WIDTH, OFFSET)).toEqual({ side: 'bottom', sideOffset: OFFSET })
  })

  it("still clips by the fixed ancestor's own overflow", () => {
    // The panel ends at 400, cutting the trigger's bottom; the box around it does not count.
    const el = phoneTrigger(150, 500)
    nest(el, SMALL_CLIP, { style: { position: 'fixed', overflowY: 'auto' }, top: 100, bottom: 400 })
    expect(popoverPlacementFor(el, WIDTH, OFFSET).sideOffset).toBe(150 - 500)
  })

  it("skips an absolute box's ancestors up to its containing block", () => {
    // The clipping box is static, so the absolute panel's containing block is the relative box
    // around it: the clipping box does not clip the panel.
    const el = phoneTrigger(143, 171)
    nest(el, { style: { position: 'relative' }, top: 0, bottom: 40 }, SMALL_CLIP, {
      style: { position: 'absolute', overflowY: 'auto' },
      top: 16,
      bottom: 860,
    })
    expect(popoverPlacementFor(el, WIDTH, OFFSET)).toEqual({ side: 'bottom', sideOffset: OFFSET })
  })

  it("clips by an absolute box's containing block", () => {
    // The relative box is the panel's containing block and clips at 400.
    const el = phoneTrigger(150, 500)
    nest(
      el,
      { style: { position: 'relative', overflowY: 'hidden' }, top: 100, bottom: 400 },
      { style: { overflowY: 'visible' }, top: 100, bottom: 400 },
      { style: { position: 'absolute' }, top: 100, bottom: 900 },
    )
    expect(popoverPlacementFor(el, WIDTH, OFFSET).sideOffset).toBe(150 - 500)
  })

  it('skips a display: contents wrapper, which has no box to clip by', () => {
    const el = phoneTrigger(143, 171)
    nest(el, { style: { display: 'contents', overflowY: 'hidden' }, top: 0, bottom: 0 })
    expect(popoverPlacementFor(el, WIDTH, OFFSET)).toEqual({ side: 'bottom', sideOffset: OFFSET })
  })

  it('falls back to the viewport where the clipped part would be empty', () => {
    // A frame whose box misses the trigger (a transformed containing block, say): the trigger is
    // on screen and pressed, so the frame cannot be hiding all of it.
    const el = phoneTrigger(143, 171)
    nest(el, SMALL_CLIP)
    expect(popoverPlacementFor(el, WIDTH, OFFSET)).toEqual({ side: 'bottom', sideOffset: OFFSET })
  })
})
