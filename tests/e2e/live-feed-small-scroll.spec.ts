import { test, expect, type Locator } from '@playwright/test'
import { openStory } from './story'

/*
 * A scroll up that is still within the 24px "at the end" threshold (the first frames of Firefox's
 * animated wheel, a slow touch drag) must stop following, or the next message jumps the log back.
 */

const SMALL_STEP_PX = 10

const scrollTop = (log: Locator): Promise<number> => log.evaluate((el) => el.scrollTop)
const count = (log: Locator): Promise<number> => log.locator('li').count()

async function nextAppend(log: Locator): Promise<void> {
  const before = await count(log)
  await expect.poll(() => count(log), { timeout: 10_000 }).toBeGreaterThan(before)
}

test('LiveFeed a small wheel scroll-up survives the next message', async ({ page }) => {
  await openStory(page, 'display-livefeed--streaming', { background: '09090b' })
  const log = page.getByRole('log', { name: 'Chat' })
  const box = (await log.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)

  // Just after an append, so the whole step lands before the next one.
  await nextAppend(log)
  const end = await scrollTop(log)
  await page.mouse.wheel(0, -SMALL_STEP_PX)
  await expect.poll(() => scrollTop(log)).toBeLessThan(end)
  const reading = await scrollTop(log)

  await nextAppend(log)
  expect(await scrollTop(log)).toBe(reading)
  await expect(page.getByRole('button', { name: 'Back to live' })).toBeVisible()

  // Scrolling back down to the end resumes.
  await page.mouse.wheel(0, 5000)
  await expect(page.getByRole('button', { name: 'Back to live' })).toBeHidden()
})
