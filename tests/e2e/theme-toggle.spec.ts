import { devices, expect, test } from '@playwright/test'
import { openStory } from './story'

// #649: the target size and the unknown-theme box are layout, so they are read in a browser.
const STATES = 'inputs-themetoggle--states'
const FINE_SIZE = 40
const COARSE_SIZE = 44

test('the button and its icon box have one size in every state', async ({ page }) => {
  await openStory(page, STATES)
  const sizes = await page.locator('#storybook-root button').evaluateAll((els) =>
    els.map((el) => {
      const box = el.getBoundingClientRect()
      const icon = el.querySelector('span')!.getBoundingClientRect()
      return [box.width, box.height, icon.width, icon.height, icon.x - box.x, icon.y - box.y]
    }),
  )
  expect(sizes).toHaveLength(3)
  expect(sizes[0]).toEqual([FINE_SIZE, FINE_SIZE, 16, 16, 12, 12])
  expect(sizes[1]).toEqual(sizes[0])
  expect(sizes[2]).toEqual(sizes[0])
})

test('coarse pointer: the target is 44x44', async ({ browser, baseURL }) => {
  const { defaultBrowserType: _browserType, ...phone } = devices['Pixel 7']
  const context = await browser.newContext({ ...phone, baseURL, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await openStory(page, STATES)
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  for (const button of await page.locator('#storybook-root button').all()) {
    const box = (await button.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(COARSE_SIZE)
    expect(box.height).toBeGreaterThanOrEqual(COARSE_SIZE)
  }
  await context.close()
})

test('hover shows what a press does, and a press flips it', async ({ page }) => {
  await openStory(page, 'inputs-themetoggle--default')
  const button = page.getByRole('button', { name: 'Toggle theme' })
  await button.hover()
  await expect(page.getByRole('tooltip')).toHaveText('Switch to light theme')
  await button.click()
  await expect(button.locator('svg')).toHaveClass(/lucide-sun/)
})
