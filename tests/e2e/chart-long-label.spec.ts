import { expect, test, type Locator } from '@playwright/test'
import { openStory } from './story'

// strate#235: a series label with no spaces ran off the right edge. Layout only exists in a browser.
const WIDTHS = [390, 1280] as const
const VIEWPORT_HEIGHT = 900
const SWATCH_PX = 10

interface Fit {
  readonly overflow: number
  readonly right: number
  readonly limit: number
}

const fitOf = (locator: Locator): Promise<Fit> =>
  locator.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el)
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      right: Math.max(...Array.from(range.getClientRects()).map((r) => r.right)),
      // The element's own edge: text can leave the card and still be on the page.
      limit: Math.min(document.documentElement.clientWidth, el.getBoundingClientRect().right),
    }
  })

for (const width of WIDTHS) {
  for (const story of ['display-chartlegend--long-label', 'display-trendchart--long-label']) {
    test(`long legend label wraps inside the page at ${width}px ${story}`, async ({ page }) => {
      await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
      await openStory(page, story)
      const legend = page.getByRole('list', { name: 'Legend' })
      await expect(legend).toBeVisible()

      const fit = await fitOf(legend)
      expect(fit.overflow).toBe(0)
      expect(fit.right).toBeLessThanOrEqual(fit.limit)

      const swatches = await legend
        .locator('[aria-hidden="true"]')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))
      expect(swatches.length).toBeGreaterThan(1)
      for (const swatch of swatches) expect(swatch).toBe(SWATCH_PX)
    })
  }

  test(`long label wraps inside the chart hover card at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
    await openStory(page, 'display-trendchart--long-label')
    const plot = page.locator('.recharts-surface').first()
    await expect(page.locator('.recharts-yAxis-tick-labels text').first()).toBeAttached()
    const box = (await plot.boundingBox())!
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2)
    const card = page.locator('.recharts-tooltip-wrapper > div')
    await expect(card).toBeVisible()
    // The card animates to its place.
    await expect
      .poll(async () => {
        const fit = await fitOf(card)
        return fit.right <= fit.limit && fit.overflow === 0
      })
      .toBe(true)
  })
}
