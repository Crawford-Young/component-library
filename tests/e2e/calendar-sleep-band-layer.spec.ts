import { expect, test } from '@playwright/test'
import { openStory } from './story'

/* The sleep band painted over chips dropped their text to about 2:1. */

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 800 } })

test('a chip inside the sleep band paints the same with and without it', async ({ page }) => {
  // The story's 9:00 event, with the night band stretched to 10:00 over it.
  await openStory(page, 'data-weekcalendarview--sleep-mode', {
    background: '09090b',
    query: '&args=sleepEnd:10',
  })
  const chip = page.locator('[data-chip-layer] > div').first()
  // Two bands a day; Monday's morning one is the third.
  const band = page.locator('[data-testid="sleep-region"]').nth(2)
  const [c, b] = [(await chip.boundingBox())!, (await band.boundingBox())!]
  expect(c.y, 'the chip lies in a band').toBeGreaterThanOrEqual(b.y - 1)
  expect(c.y + c.height).toBeLessThanOrEqual(b.y + b.height + 1)
  // Inside the rounded corners, where the band behind would show through.
  const clip = { x: c.x + 8, y: c.y + 1, width: c.width - 16, height: c.height - 2 }
  const shaded = await page.screenshot({ clip })
  await page.addStyleTag({ content: '[data-testid="sleep-region"] { visibility: hidden }' })
  expect(shaded.equals(await page.screenshot({ clip }))).toBe(true)
})
