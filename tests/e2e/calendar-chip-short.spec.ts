import { expect, test, type Page } from '@playwright/test'
import { chipText, expectTitleFirst } from './chip-text'

/*
 * #344: a one-line chip's streak rides its time line, which wraps away whenever the whole title
 * fits only alone; the default popover now always shows the streak.
 * #345: a short chip tall enough for the title line plus the time line (a consumer hourHeight of
 * 96 here) shows the time on the second line, whole, instead of the title alone over empty space.
 * At the default hourHeight a 15-minute chip stays one 14px line.
 */

const SHORT_STREAK = 'data-calendareventchip--short-streak'
const LARGE_HOUR = 'data-weekcalendarview--large-hour-height'
const DENSE_WEEK = 'data-weekcalendarview--dense-week'
const TRIGGERS = '[class*="[container-type:inline-size]"] > button'
/** The height of a 15-minute chip at the default hourHeight (56), px. */
const DEFAULT_QUARTER_PX = 14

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

      await narrow!.click()
      const dialog = page.getByRole('dialog', { name: 'Water the garden' })
      await expect(dialog.getByText('12-day streak', { exact: true })).toBeVisible()
      await expect(dialog.locator('svg.lucide-flame')).toBeVisible()
    })

    test('#345: at hourHeight 96 every short chip shows its time whole, on line two where it wraps', async ({
      page,
    }) => {
      await openStory(page, LARGE_HOUR, hex, isDark)
      const triggers = page.locator(TRIGGERS)
      let second = 0
      for (let i = 0; i < (await triggers.count()); i++) {
        const shown = await chipText(triggers.nth(i))
        if (!shown.oneLine) continue
        const at = `${shown.title} (#${i})`
        expect(shown.time, at).toBe('whole')
        expectTitleFirst(shown, at)
        if (shown.timeOnSecondLine) second++
      }
      // The 15- and 25-minute chips; "Nap" keeps its time beside it.
      expect(second, 'chips with the time on line two').toBe(2)
      // The 20-minute chip's time line carries its streak (so `chipText` reads no bare time):
      // the flame shows on line two.
      const roadmap = page.getByRole('button', { name: /^Review the quarterly roadmap/ })
      await expect(roadmap.locator('svg')).toBeInViewport()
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
