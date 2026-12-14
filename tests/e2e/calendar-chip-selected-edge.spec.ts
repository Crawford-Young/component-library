import { expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'
import { AA_NON_TEXT, contrast } from './contrast'

/*
 * #436: a selected chip reaching the view's scroll frame lost that side of its selection ring.
 * The ring sits 1-3px outside the chip; the frame clipped it at the last column's right edge (the
 * chip ends 1px short of it) and at the end of the grid (the chip ends flush with it), in normal
 * colours (the `ring-2 ring-offset-1` box-shadow) and in forced colours (#431's Highlight outline)
 * alike. The view draws a cut side inside the chip. DenseDaySelected selects Team sync (green), an
 * overlay running to the right edge of a one-day view; DenseDaySelectedAtEnd selects two
 * side-by-side chips ending where the grid ends, the left one rose, the right one (violet) also
 * at the right edge.
 *
 * At rest each side of the box is read from 4px inside to 4px outside the edge for an unbroken
 * line in the ring colour: the ring may sit inside a side the frame would cut, but every side has
 * to show it. On a cut side, normal colours (#439): the line is the outside ring's pattern moved
 * in, page colour each side of a 2px `--ring` line, so it reaches 3:1 whatever the fill; rest,
 * focus (a 1px `--ring` band at the edge, then 2px of the text colour), selection and both read
 * apart; with focus the line sits inside the bands, never across them. Forced colours: a
 * Highlight line 1px of Canvas inside the CanvasText `::after` edge, 1px at rest and 2px focused.
 */

const DENSE_DAY_SELECTED = 'data-weekcalendarview--dense-day-selected'
const DENSE_DAY_SELECTED_AT_END = 'data-weekcalendarview--dense-day-selected-at-end'
const VIEWPORT = { width: 1280, height: 900 } as const
/** Device scale factor for the pixel reads: each CSS px is two image px. */
const SCALE = 2
/** Screenshot margin around the box, CSS px. */
const MARGIN_PX = 4
/** How far inside and outside each edge a line is read at rest, CSS px. */
const BAND_PX = 4
/** How far inside a cut side its lines are read: past the focus bands, the line and its stripes. */
const CUT_BAND_PX = 10
/** Image-px lines in a 1px band, and the fewest that show a 2px one (an edge may blend). */
const ONE_PX_LINES = SCALE
const TWO_PX_MIN_LINES = 2 * SCALE - 1
/** Share of a side's read span a line must cover to count as unbroken. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to a colour. */
const CHANNEL_SLACK = 6
/** How close a chip's cut edge sits to the frame's inner edge: inside its ring's reach. */
const MAX_FRAME_GAP_PX = 3
/**
 * Where a focused cut side's line would cross the adjacent side's focus bands (CSS px from the
 * cut edge): its stripes and line lie 3-7px in.
 */
const CROSSING_SPAN_PX = [4, 7] as const
/** The focus bands' depth, CSS px: 1px of `--ring`, then 2px of the text colour. */
const FOCUS_BANDS_PX = 3

type Side = 'top' | 'right' | 'bottom' | 'left'
type CutSide = 'right' | 'bottom'
type Rgb = readonly [number, number, number]
const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

test.use({ timezoneId: 'America/New_York', viewport: VIEWPORT, deviceScaleFactor: SCALE })

/** A screenshot of a box plus `MARGIN_PX`, as raw RGBA, with the box's edges in image px. */
interface Shot {
  readonly width: number
  readonly rgba: Buffer
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

async function shoot(page: Page, root: Locator): Promise<Shot> {
  const box = (await root.boundingBox())!
  const clipX = Math.floor(box.x) - MARGIN_PX
  const clipY = Math.floor(box.y) - MARGIN_PX
  const png = await page.screenshot({
    clip: {
      x: clipX,
      y: clipY,
      width: Math.ceil(box.x + box.width) + MARGIN_PX - clipX,
      height: Math.ceil(box.y + box.height) + MARGIN_PX - clipY,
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
    top: (box.y - clipY) * SCALE,
    right: (box.x + box.width - clipX) * SCALE,
    bottom: (box.y + box.height - clipY) * SCALE,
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
 * wholly inside; negative: outside). Over `span` (CSS px from the side's start, top or left),
 * else a horizontal side's middle third and a vertical side's third below its middle, clear of
 * the cluster a focused chip shows in its top right corner.
 */
function linePixels(shot: Shot, side: Side, i: number, span?: readonly [number, number]): Rgb[] {
  const horizontal = side === 'top' || side === 'bottom'
  const [lo, hi] = horizontal ? [shot.left, shot.right] : [shot.top, shot.bottom]
  const [from, to] =
    span === undefined
      ? horizontal
        ? [Math.ceil(lo + (hi - lo) / 3), Math.floor(lo + (2 * (hi - lo)) / 3)]
        : [Math.ceil(lo + (hi - lo) / 2), Math.floor(lo + (5 * (hi - lo)) / 6)]
      : [Math.ceil(lo + span[0] * SCALE), Math.floor(lo + span[1] * SCALE) - 1]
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

/** Whether the line `i` px in from `side` is unbroken in `colour`. */
function isLine(
  shot: Shot,
  side: Side,
  i: number,
  colour: Rgb,
  span?: readonly [number, number],
): boolean {
  const px = linePixels(shot, side, i, span)
  return px.filter((p) => near(p, colour)).length / px.length >= LINE_SHARE
}

/** The line's middle pixel by luminance order: its colour, clear of a stray glyph or blend. */
function lineColour(shot: Shot, side: Side, i: number): Rgb {
  const px = linePixels(shot, side, i)
  const sum = (p: Rgb): number => p[0] + p[1] + p[2]
  return [...px].sort((a, b) => sum(a) - sum(b))[Math.floor(px.length / 2)]!
}

interface Run {
  readonly start: number
  readonly length: number
}

/** Runs of unbroken `colour` lines from a cut side's edge inward, over `CUT_BAND_PX`. */
function runsOf(shot: Shot, side: Side, colour: Rgb): Run[] {
  const runs: Run[] = []
  for (let i = 0; i < CUT_BAND_PX * SCALE; i++) {
    if (!isLine(shot, side, i, colour)) continue
    const last = runs.at(-1)
    if (last !== undefined && last.start + last.length === i) {
      runs[runs.length - 1] = { start: last.start, length: last.length + 1 }
    } else runs.push({ start: i, length: 1 })
  }
  return runs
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
  readonly cut: readonly CutSide[]
  /** The chip's fill, as computed style writes it. */
  readonly fill: string
}

const SYNC_RIGHT: Case = {
  name: "at the view's right edge",
  story: DENSE_DAY_SELECTED,
  trigger: /^Team sync/,
  index: 0,
  cut: ['right'],
  fill: 'rgb(21, 128, 61)', // green-700
}
const GAME_BOTTOM: Case = {
  name: "at the grid's end",
  story: DENSE_DAY_SELECTED_AT_END,
  trigger: /^Team A at Team B/,
  index: 0,
  cut: ['bottom'],
  fill: 'rgb(225, 29, 72)', // rose-600
}
const GAME_CORNER: Case = {
  name: "at the right edge and the grid's end",
  story: DENSE_DAY_SELECTED_AT_END,
  trigger: /^Team A at Team B/,
  index: 1,
  cut: ['right', 'bottom'],
  fill: 'rgb(124, 58, 237)', // violet-600
}
const CASES: readonly Case[] = [SYNC_RIGHT, GAME_BOTTOM, GAME_CORNER]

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
  await expect(button).toHaveAccessibleName(/, selected$/)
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

/** Normal colours' `--ring`, the text colour and the page colour. */
async function normalColours(page: Page, root: Locator): Promise<{ ring: Rgb; text: Rgb }> {
  const text = await root.evaluate((el) => getComputedStyle(el).color)
  const [ring, txt] = await resolve(page, ['rgb(var(--ring))', text])
  return { ring: ring!, text: txt! }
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

        const shot = await shoot(page, root)
        const [ring] = await resolve(page, [colour])
        for (const side of SIDES) {
          const found: number[] = []
          for (let i = -BAND_PX * SCALE; i < BAND_PX * SCALE; i++) {
            if (isLine(shot, side, i, ring!)) found.push(i)
          }
          expect(found.length, `${side} ring lines`).toBeGreaterThan(0)
        }
        await close()
      })
    }

    test(`${theme}, normal colours: a chip ${chip.name} reads rest, focus, selection and both apart on its cut sides`, async ({
      browser,
      baseURL,
    }) => {
      const { page, button, root, close } = await openChip(browser, baseURL, 'none', hex, chip)
      const { ring, text } = await normalColours(page, root)
      const read = async (): Promise<Record<CutSide, Run[]>> => {
        const shot = await shoot(page, root)
        return { right: runsOf(shot, 'right', ring), bottom: runsOf(shot, 'bottom', ring) }
      }

      const selected = await read()
      await tabOnto(page, button)
      const both = await read()
      const bothShot = await shoot(page, root)
      // Ctrl+Enter toggles the focused chip's selection.
      await page.keyboard.press('Control+Enter')
      await expect(button).not.toHaveAccessibleName(/, selected$/)
      await expect(button).toBeFocused()
      const focused = await read()
      await button.evaluate((el) => (el as HTMLElement).blur())
      const rest = await read()

      for (const side of chip.cut) {
        const detail = (runs: Run[]): string => `${side} ${JSON.stringify(runs)}`
        // Rest: no ring line on the side at all.
        expect(rest[side], detail(rest[side])).toEqual([])
        // Focus: one 1px ring band at the edge.
        expect(focused[side].length, detail(focused[side])).toBe(1)
        expect(focused[side][0]!.start, detail(focused[side])).toBeLessThanOrEqual(1)
        expect(focused[side][0]!.length, detail(focused[side])).toBeLessThanOrEqual(ONE_PX_LINES)
        // Selection: one 2px line, page colour between it and the edge.
        expect(selected[side].length, detail(selected[side])).toBe(1)
        expect(selected[side][0]!.start, detail(selected[side])).toBeGreaterThanOrEqual(1)
        expect(selected[side][0]!.length, detail(selected[side])).toBeGreaterThanOrEqual(
          TWO_PX_MIN_LINES,
        )
        // Both: the focus band at the edge, then the selection line inside the text band.
        expect(both[side].length, detail(both[side])).toBe(2)
        const [band, line] = both[side] as [Run, Run]
        expect(band.start, detail(both[side])).toBeLessThanOrEqual(1)
        expect(band.length, detail(both[side])).toBeLessThanOrEqual(ONE_PX_LINES)
        expect(line.length, detail(both[side])).toBeGreaterThanOrEqual(TWO_PX_MIN_LINES)
        const textLines = Array.from({ length: line.start }, (_, i) =>
          isLine(bothShot, side, i, text),
        ).filter(Boolean).length
        expect(textLines, `${side} text band`).toBeGreaterThanOrEqual(TWO_PX_MIN_LINES)
      }
      await close()
    })

    test(`${theme}, normal colours: a focused selected chip ${chip.name} keeps its line inside the focus bands`, async ({
      browser,
      baseURL,
    }) => {
      const { page, button, root, close } = await openChip(browser, baseURL, 'none', hex, chip)
      const { ring, text } = await normalColours(page, root)
      await tabOnto(page, button)
      const selected = await shoot(page, root)
      // The same chip focused but not selected: its bands as #288 draws them, with no line.
      await page.keyboard.press('Control+Enter')
      await expect(button).not.toHaveAccessibleName(/, selected$/)
      const focusOnly = await shoot(page, root)
      const box = (await root.boundingBox())!
      // Each cut side's line, at its far end, against the adjacent side's bands: the bottom side
      // beside a right line (the top one is under the cluster), the left side beside a bottom one.
      // Every band pixel there reads as it does without a selection.
      const crossings: readonly { side: Side; span: readonly [number, number] }[] = chip.cut.map(
        (cut) =>
          cut === 'right'
            ? {
                side: 'bottom',
                span: [box.width - CROSSING_SPAN_PX[1], box.width - CROSSING_SPAN_PX[0]],
              }
            : {
                side: 'left',
                span: [box.height - CROSSING_SPAN_PX[1], box.height - CROSSING_SPAN_PX[0]],
              },
      )
      for (const { side, span } of crossings) {
        // Band pixels only: past the rounded corner the selected ring's own offset differs, and
        // there the outermost line is all blends.
        let bandPixels = 0
        for (let i = 0; i < FOCUS_BANDS_PX * SCALE; i++) {
          const [withLine, without] = [selected, focusOnly].map((shot) =>
            linePixels(shot, side, i, span),
          ) as [Rgb[], Rgb[]]
          const band = without
            .map((p, k) => [p, withLine[k]!] as const)
            .filter(([p]) => near(p, ring) || near(p, text))
          bandPixels += band.length
          const detail = `${side} line ${i} over ${JSON.stringify(span)}: ${JSON.stringify({ withLine, without })}`
          expect(
            band.every(([p, q]) => near(p, q)),
            detail,
          ).toBe(true)
        }
        expect(bandPixels, `${side} band pixels`).toBeGreaterThan(FOCUS_BANDS_PX * SCALE)
      }
      await close()
    })

    test(`${theme}, forced colours: a focused selected chip ${chip.name} keeps its Highlight line inside the 2px edge`, async ({
      browser,
      baseURL,
    }) => {
      const { page, button, root, close } = await openChip(browser, baseURL, 'active', hex, chip)
      const [highlight, ink, canvas] = await resolve(page, ['Highlight', 'CanvasText', 'Canvas'])
      const forcedRuns = async (): Promise<
        Record<CutSide, { ink: Run[]; canvas: Run[]; highlight: Run[] }>
      > => {
        const shot = await shoot(page, root)
        const of = (side: CutSide): { ink: Run[]; canvas: Run[]; highlight: Run[] } => ({
          ink: runsOf(shot, side, ink!),
          canvas: runsOf(shot, side, canvas!),
          highlight: runsOf(shot, side, highlight!),
        })
        return { right: of('right'), bottom: of('bottom') }
      }
      const atRest = await forcedRuns()
      await tabOnto(page, button)
      const focused = await forcedRuns()

      for (const side of chip.cut) {
        for (const [state, runs, edgeLines] of [
          ['rest', atRest[side], ONE_PX_LINES],
          ['focused', focused[side], 2 * SCALE],
        ] as const) {
          const detail = `${state} ${side} ${JSON.stringify(runs)}`
          const edge = runs.ink[0]
          const line = runs.highlight[0]
          // The CanvasText edge at the side, 1px at rest and 2px focused.
          expect(edge?.start, detail).toBeLessThanOrEqual(1)
          expect(edge!.start + edge!.length, detail).toBeGreaterThanOrEqual(edgeLines - 1)
          expect(edge!.start + edge!.length, detail).toBeLessThanOrEqual(edgeLines + 1)
          // Then Canvas, then a 2px Highlight line.
          expect(line, detail).toBeDefined()
          expect(line!.length, detail).toBeGreaterThanOrEqual(TWO_PX_MIN_LINES)
          const gap = runs.canvas.find((r) => r.start >= edge!.start + edge!.length - 1)
          expect(gap, detail).toBeDefined()
          expect(gap!.start + gap!.length, detail).toBeLessThanOrEqual(line!.start + 1)
        }
      }
      await close()
    })
  }

  for (const chip of [SYNC_RIGHT, GAME_BOTTOM]) {
    for (const focus of [false, true]) {
      test(`${theme}, normal colours: the cut-side line on a ${chip.fill} chip ${chip.name}${focus ? ', focused,' : ''} reaches 3:1 against its neighbours`, async ({
        browser,
        baseURL,
      }) => {
        const { page, button, root, close } = await openChip(browser, baseURL, 'none', hex, chip)
        expect(await root.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(chip.fill)
        const { ring } = await normalColours(page, root)
        if (focus) await tabOnto(page, button)
        const shot = await shoot(page, root)
        const side = chip.cut[0]!
        // The selection line: the innermost ring run (focused, the band at the edge comes first).
        const line = runsOf(shot, side, ring).at(-1)!
        expect(line.length).toBeGreaterThanOrEqual(TWO_PX_MIN_LINES)
        const own = lineColour(shot, side, line.start + 1)
        // Two image px past each end of the run, clear of a line that blends across a pixel.
        const outer = lineColour(shot, side, line.start - SCALE)
        const inner = lineColour(shot, side, line.start + line.length - 1 + SCALE)
        const ratios = { outer: contrast(own, outer), inner: contrast(own, inner) }
        test.info().annotations.push({
          type: 'contrast',
          description: `${theme} ${chip.fill}${focus ? ' focused' : ''} ${side}: line ${own} outer ${outer} ${ratios.outer.toFixed(2)} inner ${inner} ${ratios.inner.toFixed(2)}`,
        })
        const detail = JSON.stringify({ own, outer, inner, ratios })
        expect(ratios.outer, detail).toBeGreaterThanOrEqual(AA_NON_TEXT)
        expect(ratios.inner, detail).toBeGreaterThanOrEqual(AA_NON_TEXT)
        await close()
      })
    }
  }
}
