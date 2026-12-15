import { expect, test } from '@playwright/test'

/*
 * #425: a multi-day timed event's first day that starts at 00:00 covers the whole day, so it is
 * drawn as a #381 strip down the left quarter, not a chip filling the column that took every press
 * meant for a create. MultiDayFromMidnight is the day view of Mon 4 May, the first day of a
 * Mon 00:00 -> Wed 08:00 Hike, with Lunch at 12:00.
 */

const STORY = 'data-weekcalendarview--multi-day-from-midnight'
/** The strip's share of its day column, and the slack the chip's inset gaps take. */
const STRIP_SHARE = 0.25
const STRIP_SHARE_SLACK = 0.03
/** Where across the column a press lands: right of the strip. */
const FREE_X_SHARE = 0.7

test.use({ timezoneId: 'America/New_York' })

test('the first day from midnight is a strip, the rest of the column free', async ({ page }) => {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(09090b)`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const trigger = page.getByRole('button', { name: /^Hike ?, continues all day$/ })
  await expect(trigger).toBeVisible()
  const read = await trigger.evaluate((el, share) => {
    const strip = el.parentElement!.getBoundingClientRect()
    const column = el.closest('[data-chip-layer]')!.parentElement!.getBoundingClientRect()
    const lunch = [...document.querySelectorAll('[data-chip-layer] button')]
      .find((b) => b.textContent!.startsWith('Lunch'))!
      .getBoundingClientRect()
    // Above Lunch, right of the strip.
    const x = column.left + column.width * share
    const y = lunch.top - 20
    return {
      share: strip.width / column.width,
      freeIsCell: document.elementFromPoint(x, y)?.hasAttribute('data-drag-cell') === true,
    }
  }, FREE_X_SHARE)
  expect(Math.abs(read.share - STRIP_SHARE), JSON.stringify(read)).toBeLessThan(STRIP_SHARE_SLACK)
  expect(read.freeIsCell, JSON.stringify(read)).toBe(true)

  await trigger.click()
  const popover = page.getByRole('dialog', { name: 'Hike' })
  await expect(popover.getByText('Continues all day', { exact: true })).toBeVisible()
  await expect(popover.getByText('Mon 4, 12:00 AM – Wed 6, 8:00 AM', { exact: true })).toBeVisible()
})
