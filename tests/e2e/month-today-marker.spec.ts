import { expect, test, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'

/*
 * #319: forced colours drop the today day-number's `bg-primary` disc, so a `CanvasText` border
 * marks it there, and only there: in normal mode a border would push #301's two inset focus bands
 * 2px inward onto the disc. The forced-colours focus outline moves outside that border (offset 0,
 * in the cell's 2px padding), so focus reads against the marker instead of on top of it.
 *
 * Pixels are read off the centre row of a 1x screenshot: on the disc's widest row its left edge is
 * a vertical line, so CSS pixel n of the row is the nth pixel in from the edge (negative: outside).
 */
test.use({ timezoneId: 'America/New_York' })

const STORY = 'data-monthcalendarview--many-events'
const TODAY = new Date(2026, 4, 15, 12)
const THEMES = [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
] as const
/** CSS pixels sampled each side of the disc's left edge. */
const REACH = 3
/** Per-channel slack for anti-aliasing at the disc's edge. */
const TOLERANCE = 24

type Rgb = readonly [number, number, number]

async function open(page: Page, hex: string, forced: boolean): Promise<Locator> {
  if (forced) await page.emulateMedia({ forcedColors: 'active' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.clock.setFixedTime(TODAY)
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const today = page.locator('button[aria-current="date"]')
  await expect(today).toHaveCount(1)
  await today.scrollIntoViewIfNeeded()
  return today
}

/** The pixels from REACH left of the disc's edge to REACH inside it, on its centre row. */
async function edgeRow(page: Page, el: Locator): Promise<Rgb[]> {
  const box = (await el.boundingBox())!
  const png = await page.screenshot({
    clip: { x: box.x - REACH, y: Math.floor(box.y + box.height / 2), width: REACH * 2, height: 1 },
  })
  const row = await page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    return Array.from(ctx.getImageData(0, 0, img.width, 1).data)
  }, png.toString('base64'))
  const out: Rgb[] = []
  for (let i = 0; i < row.length; i += 4) out.push([row[i]!, row[i + 1]!, row[i + 2]!])
  return out
}

function near(a: Rgb, b: Rgb): boolean {
  return a.every((c, i) => Math.abs(c - b[i]!) <= TOLERANCE)
}

/** Pixel `n` CSS px from the edge: 0 is the first inside, -1 the first outside. */
function at(row: readonly Rgb[], n: number): Rgb {
  return row[REACH + n]!
}

function parse(css: string): Rgb {
  const m = css.match(/\d+(\.\d+)?/g)!.map(Number)
  return [m[0]!, m[1]!, m[2]!]
}

function borderOf(el: Locator): Promise<{ width: string; colour: string }> {
  return el.evaluate((node) => {
    const cs = getComputedStyle(node)
    return { width: cs.borderTopWidth, colour: cs.borderTopColor }
  })
}

for (const { theme, hex } of THEMES) {
  test(`normal mode: today keeps #301's inset focus bands on the disc's edge (${theme})`, async ({
    page,
  }) => {
    const today = await open(page, hex, false)
    expect((await borderOf(today)).width, 'at rest: no border').toBe('0px')
    const restRow = await edgeRow(page, today)

    await tabOnto(page, today)
    expect((await borderOf(today)).width, 'focused: no border').toBe('0px')
    const ring = parse(
      await page.evaluate(() => {
        const probe = document.createElement('div')
        probe.style.color = `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--ring')})`
        document.body.appendChild(probe)
        const colour = getComputedStyle(probe).color
        probe.remove()
        return colour
      }),
    )
    const text = parse(await today.evaluate((node) => getComputedStyle(node).color))
    const row = await edgeRow(page, today)
    // Band 1: 1px of --ring at the edge; band 2: 2px of the text colour inside it.
    expect(near(at(row, 0), ring), `edge px is --ring: ${at(row, 0)} vs ${ring}`).toBe(true)
    expect(near(at(row, 1), text), `second px is text: ${at(row, 1)} vs ${text}`).toBe(true)
    expect(near(at(row, 2), text), `third px is text: ${at(row, 2)} vs ${text}`).toBe(true)
    // At rest those pixels are the plain disc.
    expect(near(at(restRow, 1), text), 'at rest the disc is not the text colour').toBe(false)
  })

  test(`forced colours: today's marker shows at rest and focus is clear of it (${theme})`, async ({
    page,
  }) => {
    const today = await open(page, hex, true)
    const marker = await borderOf(today)
    expect(marker.width).toBe('2px')
    const rest = await edgeRow(page, today)
    const cell = at(rest, -1)
    const mark = parse(marker.colour)
    expect(near(mark, cell), `marker ${mark} differs from the cell ${cell}`).toBe(false)
    // The marker is painted: its two pixels differ from the cell.
    expect(near(at(rest, 0), mark), 'marker at the edge').toBe(true)
    expect(near(at(rest, 1), mark), 'marker, second px').toBe(true)
    expect(near(at(rest, 0), cell), 'marker is not the cell').toBe(false)
    expect(near(at(rest, -2), cell), 'nothing outside the marker at rest').toBe(true)

    await tabOnto(today.page(), today)
    const focused = await edgeRow(page, today)
    // The marker survives focus; the outline is drawn outside it, in a different colour.
    expect(near(at(focused, 0), mark), 'marker still drawn when focused').toBe(true)
    expect(near(at(focused, 1), mark), 'marker still drawn, second px').toBe(true)
    for (const n of [-1, -2]) {
      expect(near(at(focused, n), cell), `focus outline at ${n}: ${at(focused, n)}`).toBe(false)
      expect(near(at(focused, n), mark), `focus outline differs from marker at ${n}`).toBe(false)
    }
  })
}
