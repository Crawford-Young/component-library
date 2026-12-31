import { expect, test } from '@playwright/test'
import { openStory } from './story'

// The visually hidden data table is absolutely positioned: a chart that does not contain it lets
// it escape a scrolling area and lengthen the page behind it with blank space.
const WIDTH = 800
const HEIGHT = 600
const STORIES = [
  'display-trendchart--default',
  'display-stackedbarchart--default',
  'display-daytimeline--default',
  'gamification-leaderboard--history',
] as const

test.use({ viewport: { width: WIDTH, height: HEIGHT } })

for (const story of STORIES) {
  test(`${story} below the fold of a scrolling area adds no page scroll`, async ({ page }) => {
    await openStory(page, story)
    await expect(page.getByRole('table')).toBeAttached()

    const pageHeight = await page.evaluate((height) => {
      const chart = document.querySelector('#storybook-root > *')
      if (chart === null) throw new Error('No story')
      const area = document.createElement('div')
      area.style.cssText = `box-sizing:border-box;height:${height}px;padding:16px;overflow-y:auto`
      const above = document.createElement('div')
      above.style.height = `${2 * height}px`
      area.append(above, chart.cloneNode(true))
      document.body.replaceChildren(area)
      document.body.style.cssText = 'margin:0;padding:0;min-height:0'
      return document.documentElement.scrollHeight
    }, HEIGHT)
    expect(pageHeight).toBe(HEIGHT)
  })
}
