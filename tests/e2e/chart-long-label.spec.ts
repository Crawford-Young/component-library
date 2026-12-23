import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

// strate#235: a series label with no spaces ran off the right edge. Layout only exists in a browser.
const WIDTHS = [320, 390, 1280] as const
const VIEWPORT_HEIGHT = 900
const SWATCH_PX = 10
const WORDY_VALUE = '1,234,567.89 USD (estimated, billed monthly)'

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

async function openHoverCard(page: Page, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: VIEWPORT_HEIGHT })
  await openStory(page, 'display-trendchart--long-label')
  const plot = page.locator('.recharts-surface').first()
  await expect(page.locator('.recharts-yAxis-tick-labels text').first()).toBeAttached()
  const box = (await plot.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2)
  const card = page.locator('.recharts-tooltip-wrapper > div')
  await expect(card).toBeVisible()
  return card
}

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
    const card = await openHoverCard(page, width)
    // The card animates to its place.
    await expect
      .poll(async () => {
        const fit = await fitOf(card)
        return fit.right <= fit.limit && fit.overflow === 0
      })
      .toBe(true)
  })
}

test('a wordy value wraps in the chart hover card instead of squeezing its label', async ({
  page,
}) => {
  const card = await openHoverCard(page, 1280)
  const sizes = await card.evaluate((el, value) => {
    const row = el.querySelector('li')!
    const label = row.firstElementChild!.lastElementChild!
    label.textContent = 'Opus'
    row.lastElementChild!.textContent = value
    const range = document.createRange()
    range.selectNodeContents(row.lastElementChild!)
    const text = document.createRange()
    text.selectNodeContents(label)
    return {
      labelLines: text.getClientRects().length,
      valueRight: range.getBoundingClientRect().right,
      cardRight: el.getBoundingClientRect().right,
    }
  }, WORDY_VALUE)

  expect(sizes.labelLines).toBe(1)
  expect(sizes.valueRight).toBeLessThanOrEqual(sizes.cardRight)
})
