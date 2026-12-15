import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'
import { AA_NON_TEXT, contrast } from './contrast'

/*
 * #448: the #430 "N events continue" strip shows the chip's selection ring (an outside box-shadow,
 * #431's Highlight outline in forced colours) while a listed event is selected. In a whole-day
 * window with no after-row the grid is the scroll frame's last content and the strip runs to its
 * end, 1px short of the frame's inner edge, which clipped the ring's bottom side. The strip draws
 * that side inside itself, as a chip does (#436): page colour each side of a 2px ring line, inside
 * its 1px edge. MultiDayContinuationManyDays selects Hackathon, listed on Tuesday and Wednesday.
 *
 * The strip runs the whole day, taller than the viewport: the top side is read with the page at
 * the strip's top, the others at its bottom, each from 4px inside to 4px outside the edge, for an
 * unbroken line in the ring colour.
 *
 * Hovered, the strip takes its hover fill, and the line drawn inside it has to stay over that fill,
 * also with the strip focused, where it runs inside the focus bands: a hover fill on the button
 * painted over the root's line (and its focus bands) in both themes and colour modes.
 */

const MANY_DAYS = 'data-weekcalendarview--multi-day-continuation-many-days'
const WHOLE_DAY = 'hourStart:0;hourCount:24'
const VIEWPORT = { width: 1280, height: 900 } as const
/** Device scale factor for the pixel reads: each CSS px is two image px. */
const SCALE = 2
/** Screenshot margin around the box, CSS px. */
const MARGIN_PX = 4
/** How far inside and outside each edge a line is read, CSS px. */
const BAND_PX = 4
/** How far inside the cut side its lines are read: past the edge, the line and its stripes. */
const CUT_BAND_PX = 8
/** The fewest image-px lines that show a 2px line (an edge may blend). */
const TWO_PX_MIN_LINES = 2 * SCALE - 1
/** Share of a side's read span a line must cover to count as unbroken. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to a colour. */
const CHANNEL_SLACK = 6
/** How close the strip's bottom sits to the frame's inner edge: inside its ring's reach. */
const MAX_FRAME_GAP_PX = 3
/** Page room kept past the box's end when scrolling to it, CSS px. */
const VIEW_MARGIN_PX = 40
/** Where the pointer rests to hover the strip: this far above its bottom, CSS px. */
const HOVER_ABOVE_END_PX = 30
/** The focus bands' depth, CSS px: 1px of `--ring`, then 2px of the text colour. */
const FOCUS_BANDS_PX = 3
/** Where the hover fill is read: this far above the strip's bottom, clear of its lines, CSS px. */
const FILL_READ_PX = 16

type Side = 'top' | 'right' | 'bottom' | 'left'
type Rgb = readonly [number, number, number]
const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

/** The strip's hover fill: light `--item-hover` is its resting `--muted`, so light uses `--border` (#442). */
const THEMES = [
  { theme: 'dark', hex: '09090b', hoverFill: 'rgb(var(--item-hover))' },
  { theme: 'light', hex: 'ffffff', hoverFill: 'rgb(var(--border))' },
] as const

const MODES = [
  { mode: 'normal colours', forcedColors: 'none', colour: 'rgb(var(--ring))' },
  { mode: 'forced colours', forcedColors: 'active', colour: 'Highlight' },
] as const

const HOVER_STATES = [
  { state: 'hovered', focused: false },
  { state: 'hovered and focused', focused: true },
] as const

/**
 * A screenshot of the part of a box in the viewport plus `MARGIN_PX`, as raw RGBA, with the box's
 * edges in image px; a side the viewport cuts is at the shot's own edge.
 */
interface Shot {
  readonly width: number
  readonly rgba: Buffer
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** Scrolls the page to the box's `end`, `VIEW_MARGIN_PX` past it: the strip is taller than the viewport. */
async function scrollToEnd(root: Locator, end: 'top' | 'bottom'): Promise<void> {
  await root.evaluate(
    (el, { end, margin }) => {
      const r = el.getBoundingClientRect()
      const y =
        end === 'top'
          ? window.scrollY + r.top - margin
          : window.scrollY + r.bottom + margin - window.innerHeight
      window.scrollTo(0, y)
    },
    { end, margin: VIEW_MARGIN_PX },
  )
}

/**
 * Scrolls the page to the box's `end` (the strip is taller than the viewport) and shoots the part
 * in view. A viewport clip, not a full-page one: Chromium drops forced colours for those.
 */
async function shoot(page: Page, root: Locator, end: 'top' | 'bottom'): Promise<Shot> {
  await scrollToEnd(root, end)
  const box = (await root.boundingBox())!
  const viewport = page.viewportSize()!
  const clipX = Math.floor(box.x) - MARGIN_PX
  const clipY = Math.max(Math.floor(box.y) - MARGIN_PX, 0)
  const clipBottom = Math.min(Math.ceil(box.y + box.height) + MARGIN_PX, viewport.height)
  const png = await page.screenshot({
    clip: {
      x: clipX,
      y: clipY,
      width: Math.ceil(box.x + box.width) + MARGIN_PX - clipX,
      height: clipBottom - clipY,
    },
  })
  const { width, rgba } = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const bytes = ctx.getImageData(0, 0, img.width, img.height).data
    let bin = ''
    for (const byte of bytes) bin += String.fromCharCode(byte)
    return { width: img.width, rgba: btoa(bin) }
  }, png.toString('base64'))
  return {
    width,
    rgba: Buffer.from(rgba, 'base64'),
    left: (box.x - clipX) * SCALE,
    top: Math.max(box.y - clipY, 0) * SCALE,
    right: (box.x + box.width - clipX) * SCALE,
    bottom: Math.min(box.y + box.height - clipY, clipBottom - clipY) * SCALE,
  }
}

/** CSS colours as painted over `Canvas` (Chromium's emulated Highlight is translucent). */
async function resolve(page: Page, colours: readonly string[]): Promise<Rgb[]> {
  return page.evaluate((css) => {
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
    const under = rgba('Canvas')
    return css.map((c) => {
      const raw = rgba(c)
      return [0, 1, 2].map((k) => raw[k]! * raw[3]! + under[k]! * (1 - raw[3]!)) as unknown as Rgb
    })
  }, colours)
}

/**
 * The pixels of the line parallel to `side`, `i` image px in from its edge (0: the first line
 * wholly inside; negative: outside), over the side's middle third.
 */
function linePixels(shot: Shot, side: Side, i: number): Rgb[] {
  const horizontal = side === 'top' || side === 'bottom'
  const [lo, hi] = horizontal ? [shot.left, shot.right] : [shot.top, shot.bottom]
  const [from, to] = [Math.ceil(lo + (hi - lo) / 3), Math.floor(lo + (2 * (hi - lo)) / 3)]
  const at =
    side === 'top'
      ? Math.ceil(shot.top) + i
      : side === 'left'
        ? Math.ceil(shot.left) + i
        : side === 'bottom'
          ? Math.floor(shot.bottom) - 1 - i
          : Math.floor(shot.right) - 1 - i
  const out: Rgb[] = []
  for (let t = from; t <= to; t++) {
    const [x, y] = horizontal ? [t, at] : [at, t]
    const p = (y * shot.width + x) * 4
    out.push([shot.rgba[p]!, shot.rgba[p + 1]!, shot.rgba[p + 2]!])
  }
  return out
}

const near = (a: Rgb, b: Rgb): boolean =>
  [0, 1, 2].every((k) => Math.abs(a[k]! - b[k]!) <= CHANNEL_SLACK)

function isLine(shot: Shot, side: Side, i: number, colour: Rgb): boolean {
  const px = linePixels(shot, side, i)
  return px.filter((p) => near(p, colour)).length / px.length >= LINE_SHARE
}

/** The line's middle pixel by luminance order: its colour, clear of a stray blend. */
function lineColour(shot: Shot, side: Side, i: number): Rgb {
  const px = linePixels(shot, side, i)
  const sum = (p: Rgb): number => p[0] + p[1] + p[2]
  return [...px].sort((a, b) => sum(a) - sum(b))[Math.floor(px.length / 2)]!
}

async function openStrip(
  browser: Browser,
  baseURL: string | undefined,
  forcedColors: 'none' | 'active',
  hex: string,
): Promise<{ page: Page; root: Locator; close: () => Promise<void> }> {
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
    `/iframe.html?id=${MANY_DAYS}&viewMode=story&globals=backgrounds.value:!hex(${hex})&args=${WHOLE_DAY}`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const button = page.getByRole('button', {
    name: '5 events continue on Tuesday 5, 1 selected',
  })
  await expect(button).toBeVisible()
  const root = button.locator('xpath=..')
  // The grid is the frame's last content: the strip's bottom is where the frame clips.
  const gap = await root.evaluate((el) => {
    const frame = el.closest('[role="region"]')!
    return (
      frame.getBoundingClientRect().top +
      frame.clientTop +
      frame.clientHeight -
      el.getBoundingClientRect().bottom
    )
  })
  expect(gap).toBeLessThan(MAX_FRAME_GAP_PX)
  return { page, root, close: () => ctx.close() }
}

for (const { theme, hex, hoverFill } of THEMES) {
  for (const { mode, forcedColors, colour } of MODES) {
    test(`${theme}, ${mode}: a selected summary at the grid's end shows its ring on all four sides`, async ({
      browser,
      baseURL,
    }) => {
      const { page, root, close } = await openStrip(browser, baseURL, forcedColors, hex)
      const [ring] = await resolve(page, [colour])
      const shots = {
        top: await shoot(page, root, 'top'),
        bottom: await shoot(page, root, 'bottom'),
      }
      for (const side of SIDES) {
        // The top side off the strip's top; the others near its bottom, by the frame's end.
        const shot = shots[side === 'top' ? 'top' : 'bottom']
        const found: number[] = []
        for (let i = -BAND_PX * SCALE; i < BAND_PX * SCALE; i++) {
          if (isLine(shot, side, i, ring!)) found.push(i)
        }
        expect(found.length, `${side} ring lines`).toBeGreaterThan(0)
      }
      await close()
    })
  }

  test(`${theme}, normal colours: the summary's bottom ring line reaches 3:1 against its neighbours`, async ({
    browser,
    baseURL,
  }) => {
    const { page, root, close } = await openStrip(browser, baseURL, 'none', hex)
    const shot = await shoot(page, root, 'bottom')
    const [ring] = await resolve(page, ['rgb(var(--ring))'])
    const lines = Array.from({ length: CUT_BAND_PX * SCALE }, (_, i) => i).filter((i) =>
      isLine(shot, 'bottom', i, ring!),
    )
    expect(lines.length, JSON.stringify(lines)).toBeGreaterThanOrEqual(TWO_PX_MIN_LINES)
    const [first, last] = [lines[0]!, lines.at(-1)!]
    const own = lineColour(shot, 'bottom', first + 1)
    // Two image px past each end of the line, clear of a line that blends across a pixel.
    const outer = lineColour(shot, 'bottom', first - SCALE)
    const inner = lineColour(shot, 'bottom', last + SCALE)
    const ratios = { outer: contrast(own, outer), inner: contrast(own, inner) }
    const detail = JSON.stringify({ lines, own, outer, inner, ratios })
    expect(ratios.outer, detail).toBeGreaterThanOrEqual(AA_NON_TEXT)
    expect(ratios.inner, detail).toBeGreaterThanOrEqual(AA_NON_TEXT)
    await close()
  })

  for (const { mode, forcedColors, colour } of MODES) {
    for (const { state, focused } of HOVER_STATES) {
      test(`${theme}, ${mode}, ${state}: the summary keeps its bottom ring line over the hover fill`, async ({
        browser,
        baseURL,
      }) => {
        const { page, root, close } = await openStrip(browser, baseURL, forcedColors, hex)
        const button = root.locator(':scope > button')
        if (focused) await tabOnto(page, button)
        await scrollToEnd(root, 'bottom')
        const box = (await root.boundingBox())!
        await page.mouse.move(box.x + box.width / 2, box.y + box.height - HOVER_ABOVE_END_PX)
        expect(await button.evaluate((el) => el.matches(':hover'))).toBe(true)
        const shot = await shoot(page, root, 'bottom')
        const [ring, fill] = await resolve(page, [colour, hoverFill])
        if (forcedColors === 'none') {
          // The hover fill still shows: the line is kept by moving the fill, not by dropping it.
          const read = lineColour(shot, 'bottom', FILL_READ_PX * SCALE)
          expect(near(read, fill!), JSON.stringify({ read, fill })).toBe(true)
        }
        // Focused, the line runs inside the focus bands, whose own 1px `--ring` band is not it.
        const from = focused ? FOCUS_BANDS_PX * SCALE : 0
        const lines = Array.from({ length: CUT_BAND_PX * SCALE - from }, (_, i) => from + i).filter(
          (i) => isLine(shot, 'bottom', i, ring!),
        )
        expect(lines.length, JSON.stringify(lines)).toBeGreaterThanOrEqual(TWO_PX_MIN_LINES)
        if (focused && forcedColors === 'none') {
          // #454: the focus bands show over the hover fill, on the sides clear of the inside ring
          // line: 1px of `--ring` at the edge, then 2px of the text colour inside it.
          const [text] = await resolve(page, ['rgb(var(--foreground))'])
          const bands = Array.from({ length: FOCUS_BANDS_PX * SCALE }, (_, i) => i)
          for (const side of ['left', 'right'] as const) {
            const ringLines = bands.filter((i) => isLine(shot, side, i, ring!))
            const textLines = bands.filter((i) => isLine(shot, side, i, text!))
            const detail = JSON.stringify({ side, ringLines, textLines })
            expect(ringLines.length, detail).toBeGreaterThan(0)
            expect(textLines.length, detail).toBeGreaterThanOrEqual(TWO_PX_MIN_LINES)
            expect(Math.max(...ringLines), detail).toBeLessThan(Math.min(...textLines))
          }
        }
        await close()
      })
    }
  }
}
