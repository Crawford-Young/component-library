import { expect, test } from '@playwright/test'
import { openStory } from './story'

/* Focus must not fall to the page body after a popover action that removes its own control. */

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 800 } })

const STORY = 'data-weekcalendarview--edit-and-delete'

test('deleting from the popover by keyboard keeps focus in the calendar', async ({ page }) => {
  await openStory(page, STORY)
  await page.locator('[data-chip-layer] button[aria-haspopup]').first().focus()
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  // After Radix's own focus hand-back, which runs on a timer.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)))
  await expect(page.getByRole('region').locator(':focus')).toHaveCount(1)
})

test('Edit focuses Title and Cancel focuses Edit', async ({ page }) => {
  await openStory(page, STORY)
  await page.locator('[data-chip-layer] button[aria-haspopup]').first().focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  const edit = dialog.getByRole('button', { name: 'Edit', exact: true })
  await edit.focus()
  await page.keyboard.press('Enter')
  await expect(dialog.getByLabel('Title')).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).focus()
  await page.keyboard.press('Enter')
  await expect(edit).toBeFocused()
})
