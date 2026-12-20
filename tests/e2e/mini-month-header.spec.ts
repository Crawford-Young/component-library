import { expect, test, type Page } from '@playwright/test'

/**
 * MiniMonthSelectHeader: every month name must fit the Month select at both sizes. The trigger's
 * text span is line-clamped, so a name too wide for the trigger is cut off with no error.
 */
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

interface Case {
  readonly size: string
  readonly id: string
}

const CASES: readonly Case[] = [
  { size: 'default', id: 'inputs-minimonth--select-header' },
  { size: 'touch', id: 'inputs-minimonth--touch' },
]

async function textFits(page: Page, name: string): Promise<boolean> {
  return page
    .getByRole('combobox', { name })
    .locator('span')
    .first()
    .evaluate((el) => el.scrollWidth <= el.clientWidth)
}

for (const { size, id } of CASES) {
  test(`MiniMonthSelectHeader shows all 12 month names and the year uncut (${size})`, async ({
    page,
  }) => {
    await page.goto(`/iframe.html?id=${id}&viewMode=story`)
    await page.waitForSelector('#storybook-root:not([hidden]) > *')
    for (const month of MONTHS) {
      await page.getByRole('combobox', { name: 'Month' }).click()
      await page.getByRole('option', { name: month, exact: true }).click()
      await expect(page.getByRole('combobox', { name: 'Month' })).toContainText(month)
      expect(await textFits(page, 'Month'), `${month} fits at ${size}`).toBe(true)
      expect(await textFits(page, 'Year'), `year fits at ${size}`).toBe(true)
    }
  })
}
