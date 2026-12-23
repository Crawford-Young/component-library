import { expect, test } from '@playwright/test'
import { openStory } from './story'

// recharts gives a hidden y-axis a slot beside the plot but no room in the margin, so the
// `background` axis pushed the visible tick labels outside the svg. Layout only exists in a browser.
const STORIES = [
  'display-trendchart--default',
  'display-trendchart--with-background-bars',
  'display-trendchart--with-references-and-background',
  'display-trendchart--narrow-range',
] as const
const THEMES = [
  { theme: 'dark', background: '09090b', dark: true },
  { theme: 'light', background: 'ffffff', dark: false },
] as const

for (const story of STORIES) {
  for (const { theme, background, dark } of THEMES) {
    test(`TrendChart y-axis labels stay inside the svg ${story} (${theme})`, async ({ page }) => {
      await openStory(page, story, { background })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(dark)
      await expect(page.locator('.recharts-yAxis-tick-labels text').first()).toBeAttached()

      const labels = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.recharts-yAxis-tick-labels text')).map((text) => {
          const box = text.getBoundingClientRect()
          const svg = text.closest('svg')!.getBoundingClientRect()
          return {
            text: text.textContent,
            inside:
              box.width > 0 &&
              box.left >= svg.left &&
              box.right <= svg.right &&
              box.top >= svg.top &&
              box.bottom <= svg.bottom,
          }
        }),
      )

      expect(labels.length).toBeGreaterThan(1)
      expect(labels.filter((label) => !label.inside)).toEqual([])
    })
  }
}

test('TrendChart yDomain="data" fits the axis to the values and the band', async ({ page }) => {
  await openStory(page, 'display-trendchart--narrow-range')
  const labels = page.locator('.recharts-yAxis-tick-labels text')
  await expect(labels.first()).toBeAttached()
  const ticks = (await labels.allTextContents()).map((text) => Number.parseFloat(text))
  // Values 77-79 and a 70-75 band: the axis runs close around 70-79, not from zero.
  expect(Math.min(...ticks)).toBeGreaterThanOrEqual(65)
  expect(Math.min(...ticks)).toBeLessThanOrEqual(70)
  expect(Math.max(...ticks)).toBeGreaterThanOrEqual(79)
  expect(Math.max(...ticks)).toBeLessThanOrEqual(85)
})
