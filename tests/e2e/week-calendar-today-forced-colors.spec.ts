import { expect, test } from '@playwright/test'
import { openStory } from './story'

/* Forced colours drop the today fill, so today's date needs a mark of its own. */

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 800 } })

test('today is underlined and current in forced colours only', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 4, 6, 12))
  await openStory(page, 'data-weekcalendarview--default')
  const date = (name: RegExp) => page.getByRole('button', { name }).locator('div').last()
  await expect(page.getByRole('button', { name: /^Wed 6$/ })).toHaveAttribute(
    'aria-current',
    'date',
  )
  await expect(date(/^Wed 6$/)).toHaveCSS('text-decoration-line', 'none')
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(date(/^Wed 6$/)).toHaveCSS('text-decoration-line', 'underline')
  await expect(date(/^Tue 5$/)).toHaveCSS('text-decoration-line', 'none')
})
