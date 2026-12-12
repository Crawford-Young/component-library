import { expect, test, type Page } from '@playwright/test'

/*
 * #269: WeekCalendarView grows its hour window to hold every timed event on the shown days.
 * The OutsideHourWindow story sets 9am–5pm with events at 6:30am and 7pm, so the grid runs
 * 6am–8pm (14 hours at the default 56px). Every chip box must sit inside its day column at its
 * real time: none above the top, none past the bottom, none pinned to the top edge.
 */

const HOUR_PX = 56
const WINDOW_HOURS = 14
const WINDOW_START = 6
const TOLERANCE_PX = 1.5

const THEMES = [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
]

interface Box {
  readonly top: number
  readonly bottom: number
}

async function openStory(page: Page, hex: string): Promise<void> {
  await page.goto(
    `/iframe.html?id=data-weekcalendarview--outside-hour-window&viewMode=story&globals=backgrounds.value:!hex(${hex})`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

/** The chip's box and its day column's box (the chip layer fills the column). */
async function chipAndColumn(page: Page, name: RegExp): Promise<{ chip: Box; col: Box }> {
  const button = page.getByRole('button', { name })
  const chip = (await button.locator('xpath=..').boundingBox())!
  const col = (await button.locator('xpath=../..').boundingBox())!
  return {
    chip: { top: chip.y, bottom: chip.y + chip.height },
    col: { top: col.y, bottom: col.y + col.height },
  }
}

for (const { theme, hex } of THEMES) {
  test(`every chip sits inside the grid at its real time (${theme})`, async ({ page }) => {
    await openStory(page, hex)
    const cases = [
      { name: /^Lake swim/, start: 6.5, end: 7.5 },
      { name: /^Crew sync/, start: 9, end: 10 },
      { name: /^Supper club/, start: 19, end: 20 },
    ]
    for (const { name, start, end } of cases) {
      const { chip, col } = await chipAndColumn(page, name)
      expect(col.bottom - col.top).toBeCloseTo(WINDOW_HOURS * HOUR_PX, 0)
      expect(chip.top).toBeGreaterThanOrEqual(col.top - TOLERANCE_PX)
      expect(chip.bottom).toBeLessThanOrEqual(col.bottom + TOLERANCE_PX)
      expect(Math.abs(chip.top - col.top - (start - WINDOW_START) * HOUR_PX)).toBeLessThan(
        TOLERANCE_PX,
      )
      expect(Math.abs(chip.bottom - col.top - (end - WINDOW_START) * HOUR_PX)).toBeLessThan(
        TOLERANCE_PX,
      )
    }
  })
}

test('the hour gutter starts at 6am and ends with the 7pm row', async ({ page }) => {
  await openStory(page, '09090b')
  const region = page.getByRole('region', { name: 'Week calendar' })
  await expect(region.getByText('6am', { exact: true })).toBeVisible()
  await expect(region.getByText('7pm', { exact: true })).toBeVisible()
  await expect(region.getByText('5am', { exact: true })).toHaveCount(0)
  await expect(region.getByText('8pm', { exact: true })).toHaveCount(0)
})
