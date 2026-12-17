import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * #250: a read-only 3-day WeekCalendarView on a 390px phone, with `hourStart` honoured without any
 * mutation handler. ThreeDayPhone grows to 6am for Monday's 06:00 event; ThreeDayPhoneFixed
 * (`fixedWindow`) holds the grid at the 7am `hourStart`.
 */
const PHONE = { width: 390, height: 844 } as const
const GROWN_FIRST_HOUR = '6am'
const HELD_FIRST_HOUR = '7am'
const DAY_COLUMNS = 3
const OVERFLOW_TOLERANCE_PX = 1
const DRAG_PX = 80
const DRAG_STEPS = 8
const EDGE_PX = 2

const STORIES = [
  { id: 'data-weekcalendarview--three-day-phone', firstHour: GROWN_FIRST_HOUR },
  { id: 'data-weekcalendarview--three-day-phone-fixed', firstHour: HELD_FIRST_HOUR },
] as const

async function show(page: Page, id: string): Promise<void> {
  await page.setViewportSize(PHONE)
  await openStory(page, id, { background: '09090b' })
}

for (const { id, firstHour } of STORIES) {
  test.describe(id, () => {
    test('shows three day columns', async ({ page }) => {
      await show(page, id)
      const region = page.getByRole('region', { name: '3-day calendar' })
      await expect(region.locator('button[aria-pressed]')).toHaveCount(DAY_COLUMNS)
    })

    test(`the first hour label is ${firstHour}`, async ({ page }) => {
      await show(page, id)
      const labels = await page
        .getByRole('region', { name: '3-day calendar' })
        .locator('[aria-hidden="true"].text-muted-foreground')
        .allTextContents()
      expect(labels.find((t) => /^\d{1,2}[ap]m$/.test(t.trim()))?.trim()).toBe(firstHour)
    })

    test('the page does not scroll horizontally', async ({ page }) => {
      await show(page, id)
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }))
      expect(scroll).toBeLessThanOrEqual(client + OVERFLOW_TOLERANCE_PX)
    })

    test('a drag or resize press on a read-only chip moves and resizes nothing', async ({
      page,
    }) => {
      await show(page, id)
      const chip = page
        .getByRole('region', { name: '3-day calendar' })
        .getByRole('button', { name: /Standup/ })
        .first()
      const before = (await chip.boundingBox())!
      const x = before.x + before.width / 2
      await page.mouse.move(x, before.y + before.height / 2)
      await page.mouse.down()
      await page.mouse.move(x, before.y + before.height / 2 + DRAG_PX, { steps: DRAG_STEPS })
      await page.mouse.up()
      await page.mouse.move(x, before.y + before.height - EDGE_PX)
      await page.mouse.down()
      await page.mouse.move(x, before.y + before.height + DRAG_PX, { steps: DRAG_STEPS })
      await page.mouse.up()
      await expect.poll(async () => await chip.boundingBox()).toEqual(before)
    })
  })
}
