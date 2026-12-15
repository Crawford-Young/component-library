import { expect, test } from '@playwright/test'

/*
 * #452 review: closing a popover returns focus to its trigger without scrolling the page only
 * while the viewport shows some of the trigger. A trigger the page has been scrolled wholly away
 * from is scrolled back into view as it takes focus, as Radix did, so focus never lands off screen.
 */

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 400 } })

const SCROLL_AWAY_PX = 2000

test('Escape after scrolling a chip wholly off screen brings it back into view', async ({
  page,
}) => {
  await page.goto(
    `/iframe.html?id=data-weekcalendarview--default&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  const trigger = page.locator('[data-chip-layer] button').first()
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog').first()
  await expect(dialog).toHaveAttribute('data-state', 'open')
  await page.evaluate((y) => window.scrollBy(0, y), SCROLL_AWAY_PX)
  const away = (await trigger.boundingBox())!
  // Wholly off screen before the close.
  expect(away.y + away.height, JSON.stringify(away)).toBeLessThanOrEqual(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
  const box = (await trigger.boundingBox())!
  const at = JSON.stringify(box)
  expect(box.y + box.height, at).toBeGreaterThan(0)
  expect(box.y, at).toBeLessThan(400)
})
