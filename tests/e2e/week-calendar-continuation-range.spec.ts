import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * #427: a middle-day continuation's popover (#381) says when the whole event starts and ends, as a
 * line under "Continues all day": the strip is 8px wide at its narrowest and gives no other way to
 * learn the range. The same holds for an event listed under the "N events continue" strip (#430),
 * which opens the same popover. The stories' times are local wall-clock, read in the pinned zone.
 */

const ONE = 'data-weekcalendarview--multi-day-continuation'
const MANY = 'data-weekcalendarview--multi-day-continuation-many'

test.use({ timezoneId: 'America/New_York' })

async function showStory(page: Page, story: string, args = ''): Promise<void> {
  await openStory(page, story, { background: '09090b', query: args })
}

test('a middle-day strip opens a popover with the whole event range', async ({ page }) => {
  await showStory(page, ONE)
  await page.getByRole('button', { name: /^Conference/ }).click()
  const popover = page.getByRole('dialog', { name: 'Conference' })
  await expect(popover.getByText('Continues all day', { exact: true })).toBeVisible()
  await expect(popover.getByText('Mon 4, 8:00 PM – Thu 7, 8:00 AM', { exact: true })).toBeVisible()
})

test('in 24-hour mode too', async ({ page }) => {
  await showStory(page, ONE, '&args=use24h:!true')
  await page.getByRole('button', { name: /^Conference/ }).click()
  const popover = page.getByRole('dialog', { name: 'Conference' })
  await expect(popover.getByText('Mon 4, 20:00 – Thu 7, 08:00', { exact: true })).toBeVisible()
})

test('an event listed under the summary strip opens the same range', async ({ page }) => {
  await showStory(page, MANY)
  await page.getByRole('button', { name: '5 events continue on Tuesday 5' }).click()
  const list = page.getByRole('dialog', { name: 'Tuesday 5, continuing all day' })
  // Road trip starts on Sunday 3 May, before the shown week.
  for (const [title, range] of [
    ['Festival', 'Mon 4, 9:00 PM – Wed 6, 10:00 AM'],
    ['Road trip', 'Sun 3, 10:00 PM – Wed 6, 7:00 AM'],
  ] as const) {
    await list.getByRole('button', { name: new RegExp(`^${title}`) }).click()
    const popover = page.getByRole('dialog', { name: title })
    await expect(popover.getByText('Continues all day', { exact: true })).toBeVisible()
    await expect(popover.getByText(range, { exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(popover).toBeHidden()
  }
})
