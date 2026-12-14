import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'

/*
 * #436: a selected chip reaching the view's scroll frame lost that side of its selection ring.
 * The ring sits 1-3px outside the chip; the frame clipped it at the last column's right edge (the
 * chip ends 1px short of it) and at the end of the grid (the chip ends flush with it), in normal
 * colours (the `ring-2 ring-offset-1` box-shadow) and in forced colours (#431's Highlight outline)
 * alike. The view draws a cut side inside the chip. DenseDaySelected selects Team sync, an overlay
 * running to the right edge of a one-day view; DenseDaySelectedAtEnd selects two side-by-side
 * chips ending where the grid ends, the right one also at the right edge.
 *
 * At rest each side of the box is read from 4px inside to 4px outside the edge for an unbroken
 * line in the ring colour: the ring may sit inside a side the frame would cut, but every side has
 * to show it. With the trigger focused, the inside line on a cut side steps inside the focus
 * bands (a 1px `--ring` band at the edge, then 2px of the text colour) instead of covering them.
 */

const DENSE_DAY_SELECTED = 'data-weekcalendarview--dense-day-selected'
const DENSE_DAY_SELECTED_AT_END = 'data-weekcalendarview--dense-day-selected-at-end'
const VIEWPORT = { width: 1280, height: 900 } as const
/** Device scale factor for the pixel reads: each CSS px is two image px. */
const SCALE = 2
/** Screenshot margin around the box, CSS px. */
const MARGIN_PX = 4
/** How far inside and outside each edge a line is read, CSS px. */
const BAND_PX = 4
/** How far inside a focused cut side its lines are read: past the 3px bands and the 2px line. */
const FOCUS_BAND_PX = 6
/** The focus bands' text-colour band is 2px: at least this many image-px lines of it must show. */
const MIN_TEXT_LINES = 3
/** Share of a side's read span a line must cover to count as unbroken. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to a colour. */
const CHANNEL_SLACK = 6
/** How close a chip's cut edge sits to the frame's inner edge: inside its ring's reach. */
const MAX_FRAME_GAP_PX = 3

type Side = 'top' | 'right' | 'bottom' | 'left'
const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

test.use({ timezoneId: 'America/New_York', viewport: VIEWPORT, deviceScaleFactor: SCALE })

/**
 * Per side of `root`'s box and per colour in `colours` (any CSS colour, read as painted over
 * `Canvas`), the share of the side's read span covered by a line of that colour parallel to the
 * side, at each image-px offset from `band` CSS px inside the edge (index 0) to `band` outside.
 * A horizontal side is read over its middle third; a vertical one over the third below its
 * middle, clear of the cluster a focused chip shows in its top right corner.
 */
async function sideProfiles(
  page: Page,
  root: Locator,
  colours: readonly string[],
  band: number,
): Promise<Record<Side, number[][]>> {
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
      const targets = css.map((c) => {
        const raw = rgba(c)
        return [0, 1, 2].map((k) => raw[k]! * raw[3]! + under[k]! * (1 - raw[3]!))
      })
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
      const matches = (target: number[], x: number, y: number): boolean => {
        const i = (y * img.width + x) * 4
        return [0, 1, 2].every((k) => Math.abs(data[i + k]! - target[k]!) <= slack)
      }
      // A line parallel to `side`, d image px outside its edge (negative: inside).
      const lineShare = (target: number[], side: Side, d: number): number => {
        const horizontal = side === 'top' || side === 'bottom'
        const [lo, hi] = horizontal ? [left, right] : [top, bottom]
        const [a, b] = horizontal ? [1 / 3, 2 / 3] : [1 / 2, 5 / 6]
        const from = Math.ceil(lo + a * (hi - lo))
        const to = Math.floor(lo + b * (hi - lo))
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
          if (horizontal ? matches(target, t, at) : matches(target, at, t)) hit++
        }
        return hit / (to - from + 1)
      }
      const out = {} as Record<Side, number[][]>
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        out[side] = targets.map((target) => {
          const shares: number[] = []
          for (let d = -band * scale; d < band * scale; d++) shares.push(lineShare(target, side, d))
          return shares
        })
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
      band,
      slack: CHANNEL_SLACK,
      css: colours,
    },
  )
}

const MODES = [
  { mode: 'normal colours', forcedColors: 'none', colour: 'rgb(var(--ring))' },
  { mode: 'forced colours', forcedColors: 'active', colour: 'Highlight' },
] as const

const THEMES = [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
] as const

interface Case {
  readonly name: string
  readonly story: string
  readonly trigger: RegExp
  /** Which of the triggers matching `trigger`, left to right. */
  readonly index: number
  /** The sides the scroll frame cuts, where the ring is drawn inside the chip. */
  readonly cut: readonly ('right' | 'bottom')[]
}

const CASES: readonly Case[] = [
  {
    name: "at the view's right edge",
    story: DENSE_DAY_SELECTED,
    trigger: /^Team sync.*, selected$/,
    index: 0,
    cut: ['right'],
  },
  {
    name: "at the grid's end",
    story: DENSE_DAY_SELECTED_AT_END,
    trigger: /^Team A at Team B.*, selected$/,
    index: 0,
    cut: ['bottom'],
  },
  {
    name: "at the right edge and the grid's end",
    story: DENSE_DAY_SELECTED_AT_END,
    trigger: /^Team A at Team B.*, selected$/,
    index: 1,
    cut: ['right', 'bottom'],
  },
]

async function openChip(
  browser: Browser,
  baseURL: string | undefined,
  forcedColors: 'none' | 'active',
  hex: string,
  { story, trigger, index }: Case,
): Promise<{ page: Page; button: Locator; root: Locator; close: () => Promise<void> }> {
  const ctx = await browser.newContext({
    baseURL,
    forcedColors,
    timezoneId: 'America/New_York',
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    reducedMotion: 'reduce',
  })
  const page = await ctx.newPage()
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const buttons = page.getByRole('button', { name: trigger })
  const xs = await buttons.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x))
  const order = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x)
  const button = buttons.nth(order[index]!.i)
  return { page, button, root: button.locator('xpath=..'), close: () => ctx.close() }
}

/** How far each cut side of `root` sits from the scroll frame's inner edge, CSS px. */
async function frameGaps(root: Locator): Promise<{ right: number; bottom: number }> {
  return root.evaluate((el) => {
    const frame = el.closest('[role="region"]')!
    const outer = frame.getBoundingClientRect()
    const box = el.getBoundingClientRect()
    return {
      right: outer.left + frame.clientLeft + frame.clientWidth - box.right,
      bottom: outer.top + frame.clientTop + frame.clientHeight - box.bottom,
    }
  })
}

for (const { theme, hex } of THEMES) {
  for (const chip of CASES) {
    for (const { mode, forcedColors, colour } of MODES) {
      test(`${theme}, ${mode}: a selected chip ${chip.name} shows its ring on all four sides`, async ({
        browser,
        baseURL,
      }) => {
        const { page, root, close } = await openChip(browser, baseURL, forcedColors, hex, chip)
        const gaps = await frameGaps(root)
        for (const side of chip.cut) {
          expect(gaps[side], `${side} gap ${JSON.stringify(gaps)}`).toBeLessThan(MAX_FRAME_GAP_PX)
        }

        const profiles = await sideProfiles(page, root, [colour], BAND_PX)
        for (const side of SIDES) {
          const line = Math.max(...profiles[side][0]!)
          expect(line, `${side} ${JSON.stringify(profiles[side])}`).toBeGreaterThanOrEqual(
            LINE_SHARE,
          )
        }
        await close()
      })
    }

    test(`${theme}, normal colours: a focused selected chip ${chip.name} keeps its focus bands`, async ({
      browser,
      baseURL,
    }) => {
      const { page, button, root, close } = await openChip(browser, baseURL, 'none', hex, chip)
      await tabOnto(page, button)
      const text = await root.evaluate((el) => getComputedStyle(el).color)
      const profiles = await sideProfiles(page, root, ['rgb(var(--ring))', text], FOCUS_BAND_PX)
      for (const side of chip.cut) {
        // Inside lines only, outermost first: index 0 is the last pixel inside the edge.
        const [ring, txt] = profiles[side].map((shares) =>
          shares.slice(0, FOCUS_BAND_PX * SCALE).reverse(),
        ) as [number[], number[]]
        const isRing = ring.map((s) => s >= LINE_SHARE)
        const isText = txt.map((s) => s >= LINE_SHARE)
        // The text-colour band: its longest run of lines.
        let [runStart, runLength] = [0, 0]
        for (let i = 0, start = 0; i < isText.length; i++) {
          if (!isText[i]) start = i + 1
          else if (i - start + 1 > runLength) [runStart, runLength] = [start, i - start + 1]
        }
        const detail = `${side} ring ${JSON.stringify(ring)} text ${JSON.stringify(txt)}`
        expect(runLength, `text band ${detail}`).toBeGreaterThanOrEqual(MIN_TEXT_LINES)
        expect(isRing.slice(0, runStart).includes(true), `ring band ${detail}`).toBe(true)
        expect(isRing.slice(runStart + runLength).includes(true), `inside line ${detail}`).toBe(
          true,
        )
      }
      await close()
    })
  }
}
