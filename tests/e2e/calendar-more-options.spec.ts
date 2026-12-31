import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { openStory } from './story'

/* The create popover's "More options" button hands the draft and the focus to the app's own form. */

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 800 } })

const STORY = 'data-weekcalendarview--create-more-options'
/** Longer than Radix's own focus-return timers after an unmount. */
const SETTLE_MS = 300

for (const { theme, hex } of [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
]) {
  test(`the app form opens filled in and keeps focus (${theme})`, async ({ page }) => {
    await openStory(page, STORY, { background: hex })
    await page.locator('[data-drag-cell]').nth(3).click()
    const box = page.getByRole('dialog', { name: 'New event' })
    await expect(page.getByLabel('Event title')).toBeFocused()
    await page.keyboard.type('Lunch')
    await page.getByLabel('Location').fill('Cafe')
    const more = page.getByRole('button', { name: 'More options' })
    const inner = (await more.boundingBox())!
    const outer = (await box.boundingBox())!
    expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width)
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])

    await more.click()
    await expect(page.getByLabel('Event title')).toBeHidden()
    await expect(page.getByLabel('Title')).toHaveValue('Lunch')
    await expect(page.getByLabel('Location')).toHaveValue('Cafe')
    await page.waitForTimeout(SETTLE_MS)
    expect(
      await page.evaluate(() => document.activeElement?.closest('[role=dialog]') !== null),
    ).toBe(true)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.locator('[data-chip-layer] button', { hasText: 'Lunch' })).toBeVisible()
  })
}

test('from the keyboard, focus goes to the app form and not back to the grid', async ({ page }) => {
  await openStory(page, STORY)
  await page.getByRole('button', { name: 'New event on Sunday, May 3' }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'More options' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Title')).toBeVisible()
  await page.waitForTimeout(SETTLE_MS)
  expect(await page.evaluate(() => document.activeElement?.closest('[role=dialog]') !== null)).toBe(
    true,
  )
})
