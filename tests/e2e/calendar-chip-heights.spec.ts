import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * A grid chip lays out by the height it is drawn at, not by its event's duration: at any
 * `hourHeight` every line of its text is whole inside the chip or not there at all, and the title
 * always is. It used to pick the two-line layout for every event of 30 minutes or more, so at an
 * `hourHeight` of 28 or 48 a 30-minute chip sliced both its title and its time.
 */

const STORY = 'data-weekcalendarview--chip-heights'
const TRIGGERS = '[class*="[container-type:inline-size]"] > button'
const HOUR_HEIGHTS = [28, 34, 39, 44, 48, 52, 56, 64, 72, 84, 96] as const
/** Monday to Friday's two chips each, and Saturday's overlapping pair. */
const CHIP_COUNT = 12
/** Sub-pixel slack when comparing layout boxes. */
const SLACK_PX = 0.5
/** The default `hourHeight`, whose 30-minute chips keep the title and time on lines of their own. */
const DEFAULT_HOUR_HEIGHT = 56

const THEMES = [
  { theme: 'dark', hex: '09090b', hourHeights: HOUR_HEIGHTS },
  // The theme changes no box: the light pass keeps to the compact, middle and default heights.
  { theme: 'light', hex: 'ffffff', hourHeights: [28, 48, 56] },
] as const
const WIDTHS = [390, 1280] as const

test.use({ timezoneId: 'America/New_York' })

interface Line {
  readonly text: string
  readonly isTitle: boolean
  /** How much of the line's glyph box shows, px, after every clipping box up to the chip. */
  readonly shownPx: number
  readonly heightPx: number
}

interface Chip {
  readonly name: string
  readonly heightPx: number
  readonly lines: readonly Line[]
}

/** Every drawn line of text in every grid chip, with the part of its height that shows. */
function readChips(page: Page): Promise<Chip[]> {
  return page.evaluate((sel) => {
    const range = document.createRange()
    return [...document.querySelectorAll<HTMLElement>(sel)].map((button) => {
      const chip = button.parentElement!
      const title = button.querySelector('.font-semibold')
      const lines: Line[] = []
      const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n !== null; n = walker.nextNode()) {
        // The zero-width break opportunity before a time draws nothing.
        if ((n.textContent ?? '').replace(/[\s\u200b]/g, '') === '') continue
        const clips: DOMRect[] = []
        let srOnly = false
        for (let a = n.parentElement!; a !== chip.parentElement; a = a.parentElement!) {
          const cs = getComputedStyle(a)
          // `sr-only`: named, never drawn.
          if (cs.position === 'absolute' && a !== chip && a.clientWidth <= 1) srOnly = true
          if (cs.overflow !== 'visible') clips.push(a.getBoundingClientRect())
        }
        if (srOnly) continue
        range.selectNodeContents(n)
        for (const r of range.getClientRects()) {
          const top = Math.max(r.top, ...clips.map((c) => c.top))
          const bottom = Math.min(r.bottom, ...clips.map((c) => c.bottom))
          const left = Math.max(r.left, ...clips.map((c) => c.left))
          const right = Math.min(r.right, ...clips.map((c) => c.right))
          lines.push({
            text: n.textContent ?? '',
            isTitle: title !== null && title.contains(n),
            shownPx: right - left > 0 ? Math.max(0, bottom - top) : 0,
            heightPx: r.height,
          })
        }
      }
      return {
        name: button.textContent ?? '',
        heightPx: chip.getBoundingClientRect().height,
        lines,
      }
    })
  }, TRIGGERS)
}

function expectNoCutLine(chips: readonly Chip[], at: string): void {
  expect(chips, at).toHaveLength(CHIP_COUNT)
  for (const chip of chips) {
    const label = `${at}: ${chip.name} (${chip.heightPx.toFixed(1)}px tall)`
    expect(
      chip.lines.some((line) => line.isTitle),
      `${label} has a title line`,
    ).toBe(true)
    for (const { text, isTitle, shownPx, heightPx } of chip.lines) {
      const line = `${label}, "${text}" shows ${shownPx.toFixed(1)} of ${heightPx.toFixed(1)}px`
      if (!isTitle && shownPx <= SLACK_PX) continue
      expect(shownPx, line).toBeGreaterThanOrEqual(heightPx - SLACK_PX)
    }
  }
}

for (const width of WIDTHS) {
  for (const { theme, hex, hourHeights } of THEMES) {
    test.describe(`chip heights at ${width}px (${theme})`, () => {
      test.use({ viewport: { width, height: 900 } })

      for (const hourHeight of hourHeights) {
        test(`hourHeight ${hourHeight}: no line of any chip is partly cut`, async ({ page }) => {
          await openStory(page, STORY, {
            background: hex,
            query: `&args=hourHeight:${hourHeight}`,
          })
          expectNoCutLine(await readChips(page), `${hourHeight}`)
          // An expanded day's chips show the time range, the location and the description. The
          // seven headers run Sunday to Saturday; each click moves the expansion.
          const headers = page.locator('[aria-label="Week calendar"] button[aria-pressed]')
          for (let day = 1; day <= 5; day++) {
            await headers.nth(day).click()
            expectNoCutLine(await readChips(page), `${hourHeight}, day ${day} expanded`)
          }
        })
      }
    })
  }
}

test.describe('what shows at 1280px', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  const nap = (page: Page, range: string) =>
    page.getByRole('button', { name: new RegExp(`^Nap.*${range}`) })

  test('the default 30-minute chip keeps its title and time on two lines', async ({ page }) => {
    await openStory(page, STORY, { query: `&args=hourHeight:${DEFAULT_HOUR_HEIGHT}` })
    const chip = nap(page, '8:00–8:30 AM')
    const title = (await chip.getByText('Nap', { exact: true }).boundingBox())!
    const time = (await chip.getByText('8:00', { exact: true }).boundingBox())!
    expect(time.y).toBeGreaterThanOrEqual(title.y + title.height - SLACK_PX)
  })

  test('a 30-minute chip at hourHeight 28 and 48 shows its time beside a short title', async ({
    page,
  }) => {
    for (const hourHeight of [28, 48]) {
      await openStory(page, STORY, { query: `&args=hourHeight:${hourHeight}` })
      const chip = nap(page, '8:00–8:30 AM')
      const title = (await chip.getByText('Nap', { exact: true }).boundingBox())!
      const time = (await chip.getByText('8:00', { exact: true }).boundingBox())!
      expect(time.x, `${hourHeight}`).toBeGreaterThanOrEqual(title.x + title.width)
      expect(time.y, `${hourHeight}`).toBeLessThan(title.y + title.height)
    }
  })

  test('a 30-minute chip at hourHeight 48 shows a wrapped time whole on line two', async ({
    page,
  }) => {
    await openStory(page, STORY, { query: '&args=hourHeight:48' })
    const chips = await readChips(page)
    const roadmap = chips.find((c) => /^Review.*10:00–10:30 AM/.test(c.name))!
    const time = roadmap.lines.find((line) => line.text === '10:00')!
    expect(time.shownPx).toBeGreaterThanOrEqual(time.heightPx - SLACK_PX)
  })
})
