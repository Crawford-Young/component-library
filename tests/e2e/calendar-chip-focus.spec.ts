import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * #288: a keyboard-focused calendar chip shows its focus ring on all four sides. The chip root
 * clips its text (`overflow-hidden`), and the trigger fills it top to bottom, so a ring drawn
 * outside the trigger lost its top and bottom. This reads real pixels: it screenshots the chip's
 * box plus 3px and looks, on each side, for an unbroken line in the text colour (the band that
 * stands out from the fill) and one in `--ring` (the band that stands out from the page).
 */

const CHIP_STORY = 'data-calendareventchip--focus-ring'
const WEEK = 'data-weekcalendarview--default'
const CUSTOM = 'data-weekcalendarview--custom-colors'
const NESTED = 'data-weekcalendarview--nested-overlay'
const SELECTION = 'data-weekcalendarview--selection'

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

/** Screenshot margin around the box, CSS px (pixels there are never read). */
const MARGIN_PX = 3
/** How far in from each edge a ring line may sit, CSS px. */
const BAND_PX = 5
/** Share of a side's middle third a line must cover to count as unbroken. */
const LINE_SHARE = 0.9
/** Per-channel slack when matching a pixel to a colour. */
const CHANNEL_SLACK = 6

// Story fixtures are local wall-clock times; pin the zone as playwright.config.ts does.
test.use({ timezoneId: 'America/New_York', deviceScaleFactor: 2 })

type Rgb = readonly [number, number, number]
type Side = 'top' | 'right' | 'bottom' | 'left'
const SIDES: readonly Side[] = ['top', 'right', 'bottom', 'left']

interface SideLines {
  /** Longest line in the text colour inside the band, as a share of the side's middle third. */
  readonly text: number
  /** The same for `--ring`. */
  readonly ring: number
}

async function openStory(page: Page, story: string, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

/** Land on `target` with the keyboard: one step back, then Tab onto it. */
async function tabOnto(page: Page, target: Locator): Promise<void> {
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
async function edgeLines(page: Page, el: Locator): Promise<Record<Side, SideLines>> {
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

function expectRingOnEverySide(lines: Record<Side, SideLines>, label: string): void {
  for (const side of SIDES) {
    expect(lines[side].text, `${label}: text-colour band on the ${side}`).toBeGreaterThanOrEqual(
      LINE_SHARE,
    )
    expect(lines[side].ring, `${label}: --ring band on the ${side}`).toBeGreaterThanOrEqual(
      LINE_SHARE,
    )
  }
}

function chipOf(page: Page, name: RegExp): { trigger: Locator; chip: Locator } {
  const trigger = page.getByRole('button', { name })
  return { trigger, chip: trigger.locator('xpath=..') }
}

const CHIP_CASES = [
  { label: 'standalone, default colour', story: CHIP_STORY, name: /^Default colour/ },
  { label: 'standalone, colorHex', story: CHIP_STORY, name: /^Custom colour/ },
  { label: 'standalone, overlay', story: CHIP_STORY, name: /^Overlay/ },
  { label: 'week, named colour', story: WEEK, name: /^Design review/ },
  { label: 'week, colorHex', story: CUSTOM, name: /^Sunrise run/ },
  { label: 'week, overlay', story: NESTED, name: /^Reading hour/ },
  { label: 'week, 15-minute overlay', story: NESTED, name: /^Water/ },
] as const

for (const { theme, hex, isDark } of THEMES) {
  for (const { label, story, name } of CHIP_CASES) {
    test(`focused chip shows its ring on all four sides: ${label} (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await openStory(page, story, hex, isDark)
      const { trigger, chip } = chipOf(page, name)
      await chip.scrollIntoViewIfNeeded()

      // Control: at rest no side has a text-colour line, so the detector isn't reading text.
      const rest = await edgeLines(page, chip)
      for (const side of SIDES) expect(rest[side].text, `at rest, ${side}`).toBeLessThan(LINE_SHARE)

      await tabOnto(page, trigger)
      expectRingOnEverySide(await edgeLines(page, chip), label)
    })
  }

  test(`a focused cluster button shows its ring on all four sides (${theme})`, async ({ page }) => {
    await openStory(page, CHIP_STORY, hex, isDark)
    const quickEdit = page
      .getByRole('button', { name: /^Default colour/ })
      .locator('xpath=..')
      .getByRole('button', { name: 'Quick edit' })
    await tabOnto(page, quickEdit)
    expectRingOnEverySide(await edgeLines(page, quickEdit), 'Quick edit')
  })

  test(`an overlay chip keeps its edge and a selected chip its ring while focused (${theme})`, async ({
    page,
  }) => {
    await openStory(page, NESTED, hex, isDark)
    const overlay = chipOf(page, /^Reading hour/)
    await tabOnto(page, overlay.trigger)
    await expect(overlay.chip).toHaveCSS('outline-style', 'solid')
    await expect(overlay.chip).toHaveCSS('outline-width', '1px')

    await openStory(page, SELECTION, hex, isDark)
    const selected = chipOf(page, /^Standup/)
    await tabOnto(page, selected.trigger)
    await page.keyboard.press('Control+Enter')
    await expect(selected.trigger).toHaveAccessibleName(/, selected/)
    const layers = await selected.chip.evaluate((el) =>
      (getComputedStyle(el).boxShadow.match(/rgba?\([^)]+\)[^,]*/g) ?? []).map((l) => l.trim()),
    )
    // The selected ring is outset (no `inset`), the focus bands are inset.
    expect(layers.filter((l) => !l.endsWith('inset') && !/0px 0px 0px 0px$/.test(l))).not.toEqual(
      [],
    )
    expect(layers.filter((l) => l.endsWith('inset'))).toHaveLength(2)
    expectRingOnEverySide(await edgeLines(page, selected.chip), 'selected')
  })
}
