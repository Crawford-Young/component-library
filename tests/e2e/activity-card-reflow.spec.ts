import { test, expect, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * The header's title and its streak / status / visibility group must wrap, not widen the page, on a
 * narrow card or at 200% text. Chromium's fonts only just fit at 320px, so 280px provokes it.
 */

const STORIES = ['full-featured', 'all-variants', 'goal-in-progress', 'habit-completed']
const NARROW = [
  { width: 320, fontSize: '100%' },
  { width: 280, fontSize: '100%' },
  { width: 320, fontSize: '200%' },
]

async function show(page: Page, id: string, width: number, fontSize: string): Promise<void> {
  await page.setViewportSize({ width, height: 800 })
  await openStory(page, `display-activitycard--${id}`, { background: '09090b' })
  await page.evaluate((size) => (document.documentElement.style.fontSize = size), fontSize)
}

/** How far (px) anything in a card sticks out past the card's right edge. */
function overhang(page: Page): Promise<number> {
  return page.evaluate(() =>
    Math.max(
      ...[...document.querySelectorAll('[role="img"]')].flatMap((glyph) => {
        const header = glyph.parentElement!.parentElement!
        const right = header.getBoundingClientRect().right
        return [...header.querySelectorAll('*')].map(
          (el) => el.getBoundingClientRect().right - right,
        )
      }),
    ),
  )
}

for (const id of STORIES) {
  for (const { width, fontSize } of NARROW) {
    test(`ActivityCard ${id} fits ${width}px at ${fontSize} text`, async ({ page }) => {
      await show(page, id, width, fontSize)
      expect(await overhang(page)).toBeLessThanOrEqual(0)
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth)
    })
  }
}

test('ActivityCard keeps the badges beside the title at desktop width', async ({ page }) => {
  await show(page, 'full-featured', 1280, '100%')
  const title = (await page.getByText('Team coding challenge').boundingBox())!
  const status = (await page.getByText('in_progress').boundingBox())!
  expect(status.y).toBeLessThan(title.y + title.height)
})
