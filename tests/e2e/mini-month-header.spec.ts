import { expect, test, type Page } from '@playwright/test'
import type { MiniMonthSize } from '@/components/ui/mini-month'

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
  readonly size: MiniMonthSize
  readonly id: string
}

const CASES: readonly Case[] = [
  { size: 'default', id: 'inputs-minimonthselectheader--select-header' },
  { size: 'touch', id: 'inputs-minimonthselectheader--touch' },
]

/** Spare pixels beside the text, over a hair of rounding, so a font swap can't clip a name. */
const MIN_SLACK_PX = 4

/**
 * Pixels the trigger has left for the text beyond the text itself (negative = clipped): its
 * padded content box minus the chevron, minus the measured width of the text.
 * The chevron counts at its layout width: its bounding box grows by up to 6.6px while it rotates
 * back after a pick.
 */
async function slack(page: Page, name: string): Promise<number> {
  return page.getByRole('combobox', { name }).evaluate((trigger) => {
    const text = trigger.querySelector('span') as HTMLElement
    const icon = trigger.querySelector('svg') as SVGElement
    const style = getComputedStyle(trigger)
    const range = document.createRange()
    range.selectNodeContents(text)
    const content =
      trigger.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const iconWidth = parseFloat(getComputedStyle(icon).width)
    return content - iconWidth - range.getBoundingClientRect().width
  })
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
      expect(await slack(page, 'Month'), `${month} slack at ${size}`).toBeGreaterThanOrEqual(
        MIN_SLACK_PX,
      )
      expect(await slack(page, 'Year'), `year slack at ${size}`).toBeGreaterThanOrEqual(
        MIN_SLACK_PX,
      )
    }
  })
}
