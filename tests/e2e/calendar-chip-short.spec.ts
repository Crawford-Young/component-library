import { expect, test, type Page } from '@playwright/test'
import { chipText, expectTitleFirst } from './chip-text'

/*
 * #344: a one-line chip's streak rides its time line, which wraps away whenever the whole title
 * fits only alone; the default popover now always shows the streak.
 * #345: a short chip tall enough for the title line plus the time line (a consumer hourHeight of
 * 100 here) shows the time on the second line, whole, instead of the title alone over empty space;
 * a time wider than the chip there is hidden, never cut (#287). A short chip with no definite
 * width still sizes to its title (no size containment).
 * At the default hourHeight a 15-minute chip stays one 14px line.
 */

const SHORT_STREAK = 'data-calendareventchip--short-streak'
const LARGE_HOUR = 'data-weekcalendarview--large-hour-height'
const DENSE_WEEK = 'data-weekcalendarview--dense-week'
const TRIGGERS = '[class*="[container-type:inline-size]"] > button'
/** The height of a 15-minute chip at the default hourHeight (56), px. */
const DEFAULT_QUARTER_PX = 14
/** Baseline alignment puts a 9px time line about 0.6px below a 10px title's box. */
const LINE_GAP_TOLERANCE_PX = 1.5
/** The default hourHeight of the calendar, px per hour. */
const DEFAULT_HOUR_HEIGHT = 56
/** A 28-minute chip at the default hourHeight, px. */
const PAIR_HEIGHT_PX = (28 / 60) * DEFAULT_HOUR_HEIGHT
/** LargeHourHeight's 20-minute chip, whose time line carries a 4-day streak. */
const STREAK_TITLE = 'Review the quarterly roadmap'
/** Chip widths swept on line two, px: around the time's own width. */
const SWEEP_PX = { min: 14, max: 80 } as const

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 900 } })

async function openStory(page: Page, id: string, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

for (const { theme, hex, isDark } of THEMES) {
  test.describe(`short chips (${theme})`, () => {
    test('#344: a streak that wraps away on the chip shows in its popover', async ({ page }) => {
      await openStory(page, SHORT_STREAK, hex, isDark)
      const [narrow, wide] = [0, 1].map((i) => page.locator(TRIGGERS).nth(i))
      // The fixture: at 120px the time and its streak's flame wrap away, at 240px they show.
      await expect(narrow!.locator('svg')).not.toBeInViewport()
      await expect(wide!.locator('svg')).toBeInViewport()
      // #341: the probe reads a time that carries a streak, so the title-first rule covers it.
      const [narrowShown, wideShown] = await Promise.all([chipText(narrow!), chipText(wide!)])
      expect(narrowShown.time, 'narrow streak chip').toBe('gone')
      expect(wideShown.time, 'wide streak chip').toBe('whole')
      expectTitleFirst(narrowShown, 'narrow streak chip')
      expectTitleFirst(wideShown, 'wide streak chip')

      await narrow!.click()
      const dialog = page.getByRole('dialog', { name: 'Water the garden' })
      await expect(dialog.getByText('12-day streak', { exact: true })).toBeVisible()
      await expect(dialog.locator('svg.lucide-flame')).toBeVisible()
    })

    test('#345: a short chip with no definite width sizes to its title', async ({ page }) => {
      await openStory(page, SHORT_STREAK, hex, isDark)
      const chip = page.getByTestId('shrink-to-fit').locator('> div')
      const title = chip.getByText('Water the garden')
      const titleWidth = await title.evaluate((el) => el.scrollWidth)
      expect((await chip.boundingBox())!.width).toBeGreaterThanOrEqual(titleWidth)
      await expect(title).toBeInViewport({ ratio: 1 })
    })

    test('#345: at hourHeight 100 every short chip shows its time whole, on line two where it wraps', async ({
      page,
    }) => {
      await openStory(page, LARGE_HOUR, hex, isDark)
      const triggers = page.locator(TRIGGERS)
      let second = 0
      const swept = new Set<string>()
      for (let i = 0; i < (await triggers.count()); i++) {
        const shown = await chipText(triggers.nth(i))
        if (!shown.oneLine) continue
        const at = `${shown.title} (#${i})`
        expect(shown.time, at).toBe('whole')
        expectTitleFirst(shown, at)
        if (shown.timeOnSecondLine) second++
        swept.add(shown.title)
      }
      // The 15-, 20- and 25-minute chips and the 28-minute Standup; "Nap" keeps its time beside it.
      expect(second, 'chips with the time on line two').toBeGreaterThanOrEqual(4)
      // #341: the 20-minute chip's time line carries its streak, and the sweep covers it.
      expect(swept, 'the streak chip is swept').toContain(STREAK_TITLE)
      const roadmap = page.getByRole('button', { name: new RegExp(`^${STREAK_TITLE}`) })
      await expect(roadmap.locator('svg')).toBeInViewport()
    })

    test('#345: on a chip with room for more lines the time sits right under the title', async ({
      page,
    }) => {
      await openStory(page, LARGE_HOUR, hex, isDark)
      const gaps = await page.evaluate((sel) => {
        const out: { name: string; gap: number }[] = []
        for (const b of document.querySelectorAll<HTMLElement>(sel)) {
          const row = b.firstElementChild
          const title = row?.firstElementChild
          const time = row?.querySelector('span.inline-block')
          if (!row || !title || !time) continue
          const t = title.getBoundingClientRect()
          const m = time.getBoundingClientRect()
          if (m.top <= t.top) continue // time beside the title
          out.push({ name: b.textContent ?? '', gap: m.top - t.bottom })
        }
        return out
      }, TRIGGERS)
      expect(gaps.length, 'chips with the time on a later line').toBeGreaterThan(0)
      for (const { name, gap } of gaps) expect(gap, name).toBeLessThanOrEqual(LINE_GAP_TOLERANCE_PX)
    })

    test('#345: on line two a time wider than the chip is hidden, never cut', async ({ page }) => {
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 })
        await openStory(page, LARGE_HOUR, hex, isDark)
        const triggers = page.locator(TRIGGERS)
        for (let i = 0; i < (await triggers.count()); i++) {
          const shown = await chipText(triggers.nth(i))
          expect(shown.time, `${shown.title} at ${width}px`).not.toBe('cut')
        }
      }
      // Sweep one 25px (two-line) chip across narrow widths.
      const water = page.getByRole('button', { name: /^Water the vegetable garden/ })
      for (let px = SWEEP_PX.min; px <= SWEEP_PX.max; px++) {
        await water.evaluate((el, w) => {
          el.parentElement!.style.width = `${w}px`
        }, px)
        const shown = await chipText(water)
        expect(shown.time, `${px}px`).not.toBe('cut')
      }
    })

    test('#345: a 28-minute overlay pair (10:30 / 10:35) at the default hourHeight never cuts its time at 390px', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 900 })
      // LargeHourHeight's Saturday Standup / Sync pair, back at the default hourHeight (56).
      await openStory(page, `${LARGE_HOUR}&args=hourHeight:${DEFAULT_HOUR_HEIGHT}`, hex, isDark)
      const pair = page.getByRole('button', { name: /^(Standup|Sync)/ })
      await expect(pair).toHaveCount(2)
      for (let i = 0; i < 2; i++) {
        const shown = await chipText(pair.nth(i))
        const height = (await pair.nth(i).boundingBox())!.height
        // 28 minutes at 56px an hour: the pair is the exact #345 geometry, not a taller chip.
        expect(height, shown.title).toBeCloseTo(PAIR_HEIGHT_PX, 0)
        expect(shown.time, shown.title).not.toBe('cut')
        expectTitleFirst(shown, shown.title)
      }
    })

    test('#345: at the default hourHeight a 15-minute chip stays one line', async ({ page }) => {
      await openStory(page, DENSE_WEEK, hex, isDark)
      const triggers = page.locator(TRIGGERS)
      let quarters = 0
      for (let i = 0; i < (await triggers.count()); i++) {
        const trigger = triggers.nth(i)
        const shown = await chipText(trigger)
        const height = (await trigger.boundingBox())!.height
        if (!shown.oneLine || Math.abs(height - DEFAULT_QUARTER_PX) > 0.5) continue
        quarters++
        // A 14px chip has no second line: a time that wraps there is clipped away.
        if (shown.timeOnSecondLine) expect(shown.time, shown.title).toBe('gone')
        expectTitleFirst(shown, shown.title)
      }
      expect(quarters).toBeGreaterThan(0)
    })
  })
}
