import { expect, type Locator, type Page } from '@playwright/test'

/*
 * Pixel helpers for a calendar chip's focus ring (#288), shared by the specs that read it. They
 * screenshot a box plus 3px and look, on each side, for an unbroken line in the text colour (the
 * band that stands out from the fill) and one in `--ring` (the band that stands out from the page).
 * Read at a device scale factor of 2 (`test.use({ deviceScaleFactor: 2 })`).
 */

/** Screenshot margin around the box, CSS px (pixels there are never read). */
const MARGIN_PX = 3
/** How far in from each edge a ring line may sit, CSS px. */
const BAND_PX = 5
/** Share of a side's middle third a line must cover to count as unbroken. */
export const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to a colour. */
const CHANNEL_SLACK = 6

type Rgb = readonly [number, number, number]
export type Side = 'top' | 'right' | 'bottom' | 'left'
export const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

export interface SideLines {
  /** Longest line in the text colour inside the band, as a share of the side's middle third. */
  readonly text: number
  /** The same for `--ring`. */
  readonly ring: number
}

/** Land on `target` with the keyboard: one step back, then Tab onto it. */
export async function tabOnto(page: Page, target: Locator): Promise<void> {
  await target.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(target).not.toBeFocused()
  await page.keyboard.press('Tab')
  await expect(target).toBeFocused()
  expect(await target.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
}

function parseRgb(css: string): Rgb {
  const [r, g, b] = css.match(/\d+(\.\d+)?/g)!.map(Number)
  return [r!, g!, b!]
}

/** The text colour and `--ring`, as computed style writes them. */
async function ringColours(el: Locator): Promise<{ text: Rgb; ring: Rgb }> {
  const { text, ring } = await el.evaluate((node) => {
    const probe = document.createElement('div')
    probe.style.color = `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--ring')})`
    document.body.appendChild(probe)
    const ringCss = getComputedStyle(probe).color
    probe.remove()
    return { text: getComputedStyle(node).color, ring: ringCss }
  })
  return { text: parseRgb(text), ring: parseRgb(ring) }
}

/**
 * For each side of `el`'s box, the longest line parallel to that side, within `BAND_PX` inside
 * it, of pixels matching the text colour and `--ring`, over the side's middle third. That keeps
 * clear of the rounded corners, and even a 14px chip, whose short sides are all curve, bends
 * less than a pixel there. A line of text never runs unbroken along a side.
 */
export async function edgeLines(page: Page, el: Locator): Promise<Record<Side, SideLines>> {
  const box = (await el.boundingBox())!
  const colours = await ringColours(el)
  // A clip on whole CSS px, so the box's edges sit at known (maybe fractional) image positions.
  const clipX = Math.floor(box.x) - MARGIN_PX
  const clipY = Math.floor(box.y) - MARGIN_PX
  const shot = await page.screenshot({
    clip: {
      x: clipX,
      y: clipY,
      width: Math.ceil(box.x + box.width) + MARGIN_PX - clipX,
      height: Math.ceil(box.y + box.height) + MARGIN_PX - clipY,
    },
  })
  return page.evaluate(
    async ({ png, edges, band, slack, text, ring }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${png}`
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const data = ctx.getImageData(0, 0, img.width, img.height).data
      const scale = window.devicePixelRatio
      // The box in image pixels; only pixels wholly inside it are read.
      const left = edges.left * scale
      const top = edges.top * scale
      const right = edges.right * scale
      const bottom = edges.bottom * scale
      const matches = (x: number, y: number, c: readonly number[]): boolean => {
        const i = (y * img.width + x) * 4
        return [0, 1, 2].every((k) => Math.abs(data[i + k]! - c[k]!) <= slack)
      }
      // A line d image pixels in from a side: its share of matching pixels.
      const share = (side: string, d: number, c: readonly number[]): number => {
        const horizontal = side === 'top' || side === 'bottom'
        const [lo, hi] = horizontal ? [left, right] : [top, bottom]
        const from = Math.ceil(lo + (hi - lo) / 3)
        const to = Math.floor(lo + (2 * (hi - lo)) / 3)
        const at =
          side === 'top'
            ? Math.ceil(top) + d
            : side === 'left'
              ? Math.ceil(left) + d
              : side === 'bottom'
                ? Math.floor(bottom) - 1 - d
                : Math.floor(right) - 1 - d
        let hit = 0
        for (let t = from; t <= to; t++) {
          if (horizontal ? matches(t, at, c) : matches(at, t, c)) hit++
        }
        return hit / (to - from + 1)
      }
      const longest = (side: string, c: readonly number[]): number => {
        let best = 0
        for (let d = 0; d < band * scale; d++) best = Math.max(best, share(side, d, c))
        return best
      }
      const out: Record<string, { text: number; ring: number }> = {}
      for (const side of ['top', 'right', 'bottom', 'left']) {
        out[side] = { text: longest(side, text), ring: longest(side, ring) }
      }
      return out as Record<Side, SideLines>
    },
    {
      png: shot.toString('base64'),
      edges: {
        left: box.x - clipX,
        top: box.y - clipY,
        right: box.x + box.width - clipX,
        bottom: box.y + box.height - clipY,
      },
      band: BAND_PX,
      slack: CHANNEL_SLACK,
      text: colours.text,
      ring: colours.ring,
    },
  )
}

export function expectRingOnEverySide(lines: Record<Side, SideLines>, label: string): void {
  for (const side of SIDES) {
    expect(lines[side].text, `${label}: text-colour band on the ${side}`).toBeGreaterThanOrEqual(
      LINE_SHARE,
    )
    expect(lines[side].ring, `${label}: --ring band on the ${side}`).toBeGreaterThanOrEqual(
      LINE_SHARE,
    )
  }
}
