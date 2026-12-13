import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/*
 * #389 (browser coverage for #382): a weekly Fri 20:00 -> Mon 08:00 series, viewed in the week of
 * Sun 10 May 2026, still draws the continuation of the instance that began Fri 8 May: all of
 * Sunday and Monday until 08:00. Friday 15's own instance runs into Saturday. The Weekend shift
 * story's columns are [Sun, Mon, Tue, Wed, Thu, Fri, Sat].
 */

const STORY = 'data-weekcalendarview--recurring-overnight-from-previous-week'
const COLUMNS = 7
const SUN = 0
const MON = 1
const FRI = 5
const SAT = 6
const HOURS_PER_DAY = 24
const MONDAY_END_HOUR = 8
const TOLERANCE_PX = 2

const themes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

async function openStory(page: Page, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

interface ChipBox {
  readonly top: number
  readonly height: number
  readonly columnHeight: number
}

/** Per day column, the Weekend shift chips' boxes relative to the column. */
async function readColumns(page: Page): Promise<ChipBox[][]> {
  return page.evaluate((columns) => {
    const cells = [...document.querySelectorAll('[data-drag-cell]:first-child')]
    const dayColumns = cells.map((cell) => cell.parentElement!).slice(0, columns)
    return dayColumns.map((column) => {
      const col = column.getBoundingClientRect()
      return [...column.querySelectorAll('button')]
        .filter((b) => /weekend shift/i.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))
        .map((b) => {
          const r = b.getBoundingClientRect()
          return {
            top: r.top - col.top,
            height: r.height,
            columnHeight: col.height,
          }
        })
    })
  }, COLUMNS)
}

for (const { theme, hex, isDark } of themes) {
  test.describe(theme, () => {
    test('draws the previous Friday instance on Sunday and Monday, and the next one on Friday and Saturday', async ({
      page,
    }) => {
      await openStory(page, hex, isDark)
      const cols = await readColumns(page)
      expect(cols).toHaveLength(COLUMNS)
      expect(cols.map((c) => c.length)).toEqual([1, 1, 0, 0, 0, 1, 1])

      const sun = cols[SUN]![0]!
      expect(sun.top).toBeLessThan(TOLERANCE_PX)
      expect(Math.abs(sun.height - sun.columnHeight)).toBeLessThan(TOLERANCE_PX)

      const mon = cols[MON]![0]!
      expect(mon.top).toBeLessThan(TOLERANCE_PX)
      expect(
        Math.abs(mon.height - (mon.columnHeight * MONDAY_END_HOUR) / HOURS_PER_DAY),
      ).toBeLessThan(TOLERANCE_PX)

      // The series' own instance: from Friday evening, then Saturday from its top.
      expect(cols[FRI]![0]!.top).toBeGreaterThan(0)
      expect(cols[SAT]![0]!.top).toBeLessThan(TOLERANCE_PX)
    })

    test('has no axe violations', async ({ page }) => {
      await openStory(page, hex, isDark)
      const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()
      expect(results.violations).toEqual([])
    })
  })
}
