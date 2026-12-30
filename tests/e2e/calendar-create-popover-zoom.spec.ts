import { expect, test } from '@playwright/test'
import { openStory } from './story'

/* At 200% text on a 320px screen the 18rem create popover is wider than the screen. */

const WIDTH = 320

test.use({ timezoneId: 'America/New_York', viewport: { width: WIDTH, height: 640 } })

test('the create popover stays within a 320px screen at 200% text', async ({ page }) => {
  await openStory(page, 'data-weekcalendarview--interactive')
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  await page.getByRole('button', { name: 'New event on Sunday, May 3' }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'New event' })
  await expect(dialog).toBeVisible()
  await expect
    .poll(async () => {
      const box = (await dialog.boundingBox())!
      return box.x >= 0 && box.x + box.width <= WIDTH
    })
    .toBe(true)
})
