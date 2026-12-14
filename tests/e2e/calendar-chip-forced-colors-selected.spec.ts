import { expect, test, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'

/*
 * #431: a selected chip's ring is a box-shadow, which forced colours drop, so selection showed only
 * as sr-only text there. In forced colours the root now draws a 2px Highlight outline 1px outside
 * its edge, where the normal-colours ring sits. Keyboard focus keeps its heavier inside edge, so
 * each of rest, focus, selection and selection with focus reads differently: the Highlight ring
 * tells selection apart, the inside edge's thickness tells focus apart.
 */

const SELECTION = 'data-weekcalendarview--selection'
const DENSE_DAY_SELECTED = 'data-weekcalendarview--dense-day-selected'
const VIEWPORT = { width: 1280, height: 900 } as const
/** Device scale factor for the pixel reads: each CSS px is two image px. */
const SCALE = 2
/** Screenshot margin around the box, CSS px. */
const MARGIN_PX = 4
/** How far outside the box a selection ring line may sit, CSS px. */
const RING_BAND_PX = 4
/**
 * How far inside the box it may sit on a chip at the view's right edge, whose ring side the
 * scroll frame would cut and which draws it inside instead (#436), CSS px.
 */
const EDGE_RING_INSIDE_PX = 5
/** CSS px read outside the box's left edge, and inside it, for the inside edge. */
const OUTSIDE_PX = 3
const INSIDE_PX = 3
/** Share of a side's middle third a line must cover to count as unbroken. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to a colour. */
const CHANNEL_SLACK = 6

test.use({ timezoneId: 'America/New_York', viewport: VIEWPORT })

interface Paint {
  /** Per side, the longest Highlight line just outside the box, as a share of its middle third. */
  readonly ring: Record<'top' | 'right' | 'bottom' | 'left', number>
  /** The CanvasText edge along the left side, CSS px thick. */
  readonly edge: number
}

/**
 * What the chip root paints around and along its edge, read off a screenshot. Ring lines are
 * read from `insidePx` inside each side out to `RING_BAND_PX` outside it.
 */
async function paint(page: Page, root: Locator, insidePx = 0): Promise<Paint> {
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
    async ({ png, edges, band, ringInside, outside, inside, share, slack }) => {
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
      const canvasRgb = rgba('Canvas')
      const ink = rgba('CanvasText')
      // Highlight as painted over the page (Chromium's emulated Highlight is translucent).
      const hl = rgba('Highlight')
      const highlight = [0, 1, 2].map((k) => hl[k]! * hl[3]! + canvasRgb[k]! * (1 - hl[3]!))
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
      const matches = (x: number, y: number, c: readonly number[]): boolean => {
        const i = (y * img.width + x) * 4
        return [0, 1, 2].every((k) => Math.abs(data[i + k]! - c[k]!) <= slack)
      }
      // A line parallel to `side`, d image px outside it (negative: inside): its share of matching pixels.
      const lineShare = (side: string, d: number, c: readonly number[]): number => {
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
          if (horizontal ? matches(t, at, c) : matches(at, t, c)) hit++
        }
        return hit / (to - from + 1)
      }
      const ring = { top: 0, right: 0, bottom: 0, left: 0 }
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        for (let d = -ringInside * scale; d < band * scale; d++) {
          ring[side] = Math.max(ring[side], lineShare(side, d, highlight))
        }
      }
      // The CanvasText run touching the left edge, from just outside it to `inside` px in.
      const edgeX = Math.round(left)
      const from = Math.ceil(top + (bottom - top) / 3)
      const to = Math.floor(top + (2 * (bottom - top)) / 3)
      const inked = (x: number): boolean => {
        let hit = 0
        for (let y = from; y <= to; y++) if (matches(x, y, ink)) hit++
        return hit / (to - from + 1) >= share
      }
      let edge = 0
      // Chromium may snap the painted edge a device pixel off the layout box.
      const start = [edgeX, edgeX + 1, edgeX - 1].find(inked)
      if (start !== undefined) {
        let lo = start
        let hi = start
        while (lo - 1 >= edgeX - outside * scale && inked(lo - 1)) lo--
        while (hi + 1 < edgeX + inside * scale && inked(hi + 1)) hi++
        edge = (hi - lo + 1) / scale
      }
      return { ring, edge }
    },
    {
      png: shot.toString('base64'),
      edges: {
        left: box.x - clipX,
        top: box.y - clipY,
        right: box.x + box.width - clipX,
        bottom: box.y + box.height - clipY,
      },
      band: RING_BAND_PX,
      ringInside: insidePx,
      outside: OUTSIDE_PX,
      inside: INSIDE_PX,
      share: LINE_SHARE,
      slack: CHANNEL_SLACK,
    },
  )
}

function ringed(p: Paint): boolean {
  return Object.values(p.ring).every((s) => s >= LINE_SHARE)
}

function unringed(p: Paint): boolean {
  return Object.values(p.ring).every((s) => s < LINE_SHARE)
}

test('a selected chip reads apart from rest and from focus in forced colours', async ({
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
    `/iframe.html?id=${SELECTION}&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const trigger = page.getByRole('button', { name: /^Design review/ })
  const root = trigger.locator('xpath=..')

  const rest = await paint(page, root)
  await tabOnto(page, trigger)
  const focused = await paint(page, root)
  // Ctrl+Enter toggles selection from the keyboard and keeps focus on the trigger.
  await page.keyboard.press('Control+Enter')
  await expect(trigger).toHaveAccessibleName(/, selected$/)
  await expect(trigger).toBeFocused()
  const selectedFocused = await paint(page, root)
  await trigger.blur()
  const selected = await paint(page, root)

  expect(unringed(rest), `rest ${JSON.stringify(rest)}`).toBe(true)
  expect(unringed(focused), `focused ${JSON.stringify(focused)}`).toBe(true)
  expect(ringed(selected), `selected ${JSON.stringify(selected)}`).toBe(true)
  expect(ringed(selectedFocused), `selected + focused ${JSON.stringify(selectedFocused)}`).toBe(
    true,
  )
  // Focus stays the heavier inside edge, selected or not.
  expect(rest.edge, 'rest edge').toBe(1)
  expect(selected.edge, 'selected edge').toBe(1)
  expect(focused.edge, 'focused edge').toBeGreaterThanOrEqual(2)
  expect(selectedFocused.edge, 'selected + focused edge').toBeGreaterThanOrEqual(2)
  await ctx.close()
})

// #435: an overlay chip passes `forced-colors:outline-0` (#426), which must not remove the selected
// outline (#431 puts it after `className`). DenseDaySelected's Team sync is drawn over Work and
// reaches the view's right edge, so its right ring side is the inside bar (#436).
test('a selected overlay chip draws its Highlight ring apart from focus in forced colours', async ({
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
    `/iframe.html?id=${DENSE_DAY_SELECTED}&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const trigger = page.getByRole('button', { name: /^Team sync/ })
  const root = trigger.locator('xpath=..')
  await expect(trigger).toHaveAccessibleName(/, selected$/)

  const selected = await paint(page, root, EDGE_RING_INSIDE_PX)
  const outline = await root.evaluate((node) => {
    const cs = getComputedStyle(node)
    return { style: cs.outlineStyle, width: cs.outlineWidth }
  })
  await tabOnto(page, trigger)
  const selectedFocused = await paint(page, root, EDGE_RING_INSIDE_PX)
  // Ctrl+Enter toggles selection from the keyboard and keeps focus on the trigger.
  await page.keyboard.press('Control+Enter')
  await expect(trigger).not.toHaveAccessibleName(/, selected$/)
  await expect(trigger).toBeFocused()
  const focused = await paint(page, root, EDGE_RING_INSIDE_PX)

  expect(outline).toEqual({ style: 'solid', width: '2px' })
  expect(ringed(selected), `selected ${JSON.stringify(selected)}`).toBe(true)
  expect(ringed(selectedFocused), `selected + focused ${JSON.stringify(selectedFocused)}`).toBe(
    true,
  )
  expect(unringed(focused), `focused ${JSON.stringify(focused)}`).toBe(true)
  // Selection is the Highlight ring; focus is the heavier inside edge, selected or not.
  expect(selected.edge, 'selected edge').toBe(1)
  expect(selectedFocused.edge, 'selected + focused edge').toBeGreaterThanOrEqual(2)
  expect(focused.edge, 'focused edge').toBeGreaterThanOrEqual(2)
  await ctx.close()
})

test('normal colours: a selected chip keeps its ring and draws no outline', async ({ page }) => {
  await page.goto(
    `/iframe.html?id=${SELECTION}&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const trigger = page.getByRole('button', { name: /^Design review/ })
  await trigger.click({ modifiers: ['ControlOrMeta'] })
  await expect(trigger).toHaveAccessibleName(/, selected$/)
  const root = await trigger.locator('xpath=..').evaluate((node) => {
    const cs = getComputedStyle(node)
    return { outline: cs.outlineStyle, shadow: cs.boxShadow }
  })
  expect(root.outline).toBe('none')
  expect(root.shadow).not.toBe('none')
})
