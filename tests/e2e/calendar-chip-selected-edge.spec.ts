import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * #436: a selected chip reaching the view's right edge lost the right side of its selection ring.
 * The ring sits 1-3px outside the chip and the chip ends 1px short of the scroll frame's edge, so
 * the frame clipped that side, in normal colours (the `ring-2 ring-offset-1` box-shadow) and in
 * forced colours (#431's Highlight outline) alike. DenseDaySelected selects Team sync, an overlay
 * running to the right edge of a one-day view. Each side of its box is read from 4px inside to
 * 4px outside the edge for an unbroken line in the ring colour: the ring may sit inside a side the
 * frame would cut, but every side has to show it.
 */

const DENSE_DAY_SELECTED = 'data-weekcalendarview--dense-day-selected'
const VIEWPORT = { width: 1280, height: 900 } as const
/** Device scale factor for the pixel reads: each CSS px is two image px. */
const SCALE = 2
/** Screenshot margin around the box, CSS px. */
const MARGIN_PX = 4
/** How far inside and outside each edge a ring line may sit, CSS px. */
const BAND_PX = 4
/** Share of a side's middle third a line must cover to count as unbroken. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to a colour. */
const CHANNEL_SLACK = 6

type Side = 'top' | 'right' | 'bottom' | 'left'
const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

test.use({ timezoneId: 'America/New_York', viewport: VIEWPORT, deviceScaleFactor: SCALE })

/**
 * Per side of `root`'s box, the longest line parallel to it, within `BAND_PX` either side of the
 * edge, of pixels in `colour` (any CSS colour, read as painted over `Canvas`), as a share of the
 * side's middle third.
 */
async function ringLines(page: Page, root: Locator, colour: string): Promise<Record<Side, number>> {
  const box = (await root.boundingBox())!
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
    async ({ png, edges, band, slack, css }) => {
      const rgba = (value: string): number[] => {
        const probe = document.createElement('div')
        probe.style.color = value
        document.body.appendChild(probe)
        const parts = getComputedStyle(probe)
          .color.match(/[\d.]+/g)!
          .map(Number)
        probe.remove()
        return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1]
      }
      // Chromium's emulated Highlight is translucent: match it as painted over the page.
      const under = rgba('Canvas')
      const raw = rgba(css)
      const target = [0, 1, 2].map((k) => raw[k]! * raw[3]! + under[k]! * (1 - raw[3]!))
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
      const left = edges.left * scale
      const top = edges.top * scale
      const right = edges.right * scale
      const bottom = edges.bottom * scale
      const matches = (x: number, y: number): boolean => {
        const i = (y * img.width + x) * 4
        return [0, 1, 2].every((k) => Math.abs(data[i + k]! - target[k]!) <= slack)
      }
      // A line parallel to `side`, d image px outside its edge (negative: inside).
      const lineShare = (side: Side, d: number): number => {
        const horizontal = side === 'top' || side === 'bottom'
        const [lo, hi] = horizontal ? [left, right] : [top, bottom]
        const from = Math.ceil(lo + (hi - lo) / 3)
        const to = Math.floor(lo + (2 * (hi - lo)) / 3)
        const at =
          side === 'top'
            ? Math.floor(top) - 1 - d
            : side === 'left'
              ? Math.floor(left) - 1 - d
              : side === 'bottom'
                ? Math.ceil(bottom) + d
                : Math.ceil(right) + d
        let hit = 0
        for (let t = from; t <= to; t++) {
          if (horizontal ? matches(t, at) : matches(at, t)) hit++
        }
        return hit / (to - from + 1)
      }
      const out = { top: 0, right: 0, bottom: 0, left: 0 }
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        for (let d = -band * scale; d < band * scale; d++) {
          out[side] = Math.max(out[side], lineShare(side, d))
        }
      }
      return out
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
      css: colour,
    },
  )
}

const MODES = [
  { mode: 'normal colours', forcedColors: 'none', colour: 'rgb(var(--ring))' },
  { mode: 'forced colours', forcedColors: 'active', colour: 'Highlight' },
] as const

for (const { mode, forcedColors, colour } of MODES) {
  test(`${mode}: a selected chip at the view's right edge shows its ring on all four sides`, async ({
    browser,
    baseURL,
  }) => {
    const ctx = await browser.newContext({
      baseURL,
      forcedColors,
      timezoneId: 'America/New_York',
      viewport: VIEWPORT,
      deviceScaleFactor: SCALE,
      reducedMotion: 'reduce',
    })
    const page = await ctx.newPage()
    await page.goto(
      `/iframe.html?id=${DENSE_DAY_SELECTED}&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
    )
    await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
    const trigger = page.getByRole('button', { name: /^Team sync.*, selected$/ })
    const root = trigger.locator('xpath=..')
    // The chip reaches the view's right edge: the scroll frame's inner edge is within its ring.
    const gap = await root.evaluate((el) => {
      const frame = el.closest('[role="region"]')!
      const inner = frame.getBoundingClientRect().left + frame.clientLeft + frame.clientWidth
      return inner - el.getBoundingClientRect().right
    })
    expect(gap).toBeLessThan(3)

    const lines = await ringLines(page, root, colour)
    for (const side of SIDES) {
      expect(lines[side], `${side} ${JSON.stringify(lines)}`).toBeGreaterThanOrEqual(LINE_SHARE)
    }
    await ctx.close()
  })
}
