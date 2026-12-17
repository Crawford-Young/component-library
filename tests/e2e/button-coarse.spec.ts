import { devices, expect, test } from '@playwright/test'
import { openStory } from './story'

const STORY = 'inputs-button--coarse-pointer'
const COARSE_MIN = 44
const FINE_HEIGHTS: Record<string, number> = { Default: 40, Small: 32, 'Extra small': 28 }

async function boxes(
  page: import('@playwright/test').Page,
): Promise<{ label: string; width: number; height: number }[]> {
  return page.$$eval('#storybook-root button', (els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return { label: el.textContent || 'icon', width: r.width, height: r.height }
    }),
  )
}

test('coarse pointer: every button is at least 44x44', async ({ browser, baseURL }) => {
  const { defaultBrowserType: _browserType, ...phone } = devices['Pixel 7']
  const context = await browser.newContext({ ...phone, baseURL, reducedMotion: 'reduce' })
  const page = await context.newPage()
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  await openStory(page, STORY)
  const all = await boxes(page)
  expect(all).toHaveLength(4)
  for (const b of all) {
    expect(b.height).toBeGreaterThanOrEqual(COARSE_MIN)
    expect(b.width).toBeGreaterThanOrEqual(COARSE_MIN)
  }
  await context.close()
})

test('fine pointer keeps 40 / 32 / 28px heights and a 40px icon', async ({ page }) => {
  await openStory(page, STORY)
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false)
  for (const b of await boxes(page)) {
    expect(b.height).toBe(FINE_HEIGHTS[b.label] ?? 40)
    if (b.label === 'icon') expect(b.width).toBe(40)
  }
})
