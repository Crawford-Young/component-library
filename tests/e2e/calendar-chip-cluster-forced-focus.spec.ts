import { expect, test, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'

/*
 * #432: in forced colours a focused cluster button's 2px ring lies over the chip's 1px CanvasText
 * `::after` edge (#426) where the button meets it, the top for every button and the right for the
 * corner one. Chromium's forced Highlight is translucent, so the ring's outer pixel there read as
 * the edge showing through it, and the ring as 1px. A focused cluster button now fills with Canvas
 * in forced colours, the chip's own fill there, so its ring paints over Canvas on every side.
 */

const QUICK_ACTIONS = 'data-weekcalendarview--quick-actions'
const VIEWPORT = { width: 1280, height: 900 } as const
/** Device scale factor the issue's probe read at. */
const SCALE = 4
/** Screenshot margin around the box, CSS px. */
const MARGIN_PX = 3
/** How far in from each side a ring line may sit, CSS px (one more outside, for snapping). */
const BAND_PX = 4
/** Share of a side's middle third a line must cover to count. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to the ring colour. */
const CHANNEL_SLACK = 6
/** The ring's width, CSS px (`FOCUS_BANDS`' 2px outline). */
const RING_PX = 2

type Side = 'top' | 'right' | 'bottom' | 'left'

test.use({ timezoneId: 'America/New_York', viewport: VIEWPORT })

/** Per side, how many CSS px of lines along it are in the focused button's ring colour. */
async function ringWidths(page: Page, el: Locator): Promise<Record<Side, number>> {
  const box = (await el.boundingBox())!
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
  const outline = await el.evaluate((node) => getComputedStyle(node).outlineColor)
  return page.evaluate(
    async ({ png, edges, band, share, slack, outline }) => {
      const rgba = (colour: string): number[] => {
        const probe = document.createElement('div')
        probe.style.color = colour
        document.body.appendChild(probe)
        const parts = getComputedStyle(probe)
          .color.match(/[\d.]+/g)!
          .map(Number)
        probe.remove()
        return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1]
      }
      // The ring as painted over the chip's Canvas fill.
      const fill = rgba('Canvas')
      const o = outline.match(/[\d.]+/g)!.map(Number)
      const alpha = o[3] ?? 1
      const ring = [0, 1, 2].map((k) => o[k]! * alpha + fill[k]! * (1 - alpha))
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
        return [0, 1, 2].every((k) => Math.abs(data[i + k]! - ring[k]!) <= slack)
      }
      // Whether the line d image px in from `side` (negative: outside) is ring over its middle third.
      const isRing = (side: Side, d: number): boolean => {
        const horizontal = side === 'top' || side === 'bottom'
        const [lo, hi] = horizontal ? [left, right] : [top, bottom]
        const from = Math.ceil(lo + (hi - lo) / 3)
        const to = Math.floor(lo + (2 * (hi - lo)) / 3)
        const at =
          side === 'top'
            ? Math.round(top) + d
            : side === 'left'
              ? Math.round(left) + d
              : side === 'bottom'
                ? Math.round(bottom) - 1 - d
                : Math.round(right) - 1 - d
        let hit = 0
        for (let t = from; t <= to; t++) if (horizontal ? matches(t, at) : matches(at, t)) hit++
        return hit / (to - from + 1) >= share
      }
      const out = {} as Record<Side, number>
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        let lines = 0
        for (let d = -scale; d < band * scale; d++) if (isRing(side, d)) lines++
        out[side] = lines / scale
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
      share: LINE_SHARE,
      slack: CHANNEL_SLACK,
      outline,
    },
  )
}

const BUTTONS: readonly {
  readonly chip: RegExp
  readonly role: 'button' | 'checkbox'
  readonly name: string
}[] = [
  { chip: /^Morning run/, role: 'button', name: 'Quick edit' },
  { chip: /^Morning run/, role: 'button', name: 'Quick delete' },
  { chip: /^Morning run/, role: 'checkbox', name: 'Mark complete' },
  { chip: /^Morning run/, role: 'button', name: 'Lock event' },
  // A fixed event's lock shows at rest, in the corner.
  { chip: /^Deep work/, role: 'button', name: 'Unlock event' },
]

for (const { chip, role, name } of BUTTONS) {
  test(`${name} on ${chip.source.slice(1)}: a 2px focus ring on every side in forced colours`, async ({
    browser,
    baseURL,
  }) => {
    const ctx = await browser.newContext({
      baseURL,
      forcedColors: 'active',
      timezoneId: 'America/New_York',
      viewport: VIEWPORT,
      deviceScaleFactor: SCALE,
      reducedMotion: 'reduce',
    })
    const page = await ctx.newPage()
    await page.goto(
      `/iframe.html?id=${QUICK_ACTIONS}&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
    )
    await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
    const root = page.getByRole('button', { name: chip }).locator('xpath=..')
    const button = root.getByRole(role, { name, exact: true })
    await tabOnto(page, button)
    const widths = await ringWidths(page, button)
    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      expect(widths[side], `${side} ${JSON.stringify(widths)}`).toBeCloseTo(RING_PX, 0)
    }
    await ctx.close()
  })
}
