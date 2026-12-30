import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

// 320px wide at 200% text: everything stays on screen. Layout only exists in a browser.
const PHONE = { width: 320, height: 600 }
/** Sub-pixel rounding. */
const TOLERANCE = 1

test.use({ viewport: PHONE })

async function openLarge(page: Page, id: string): Promise<void> {
  await openStory(page, id)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
}

/** Names of the elements matching `selector` whose box leaves the screen sideways. */
const offScreen = (page: Page, selector: string): Promise<string[]> =>
  page.locator(selector).evaluateAll(
    (elements, { width, tolerance }) =>
      elements
        .filter((element) => {
          const { left, right } = element.getBoundingClientRect()
          return left < -tolerance || right > width + tolerance
        })
        .map((element) => element.getAttribute('aria-label') ?? element.textContent ?? ''),
    { width: PHONE.width, tolerance: TOLERANCE },
  )

test('BottomNav: all five items are on screen', async ({ page }) => {
  await openLarge(page, 'layout-bottomnav--default')
  await expect(page.locator('nav > *')).toHaveCount(5)
  expect(await offScreen(page, 'nav > *, nav > * > span')).toEqual([])
})

for (const variant of ['default', 'pills'] as const) {
  test(`Tabs ${variant}: every tab is on screen`, async ({ page }) => {
    await openLarge(page, `navigation-tabs--${variant}`)
    await expect(page.getByRole('tab')).toHaveCount(3)
    expect(await offScreen(page, '[role=tab]')).toEqual([])
  })
}

test('PaginationControl: wraps with a fine pointer', async ({ page }) => {
  await openLarge(page, 'data-paginationcontrol--many-pages')
  await expect(page.getByRole('button', { name: 'Go to next page' })).toBeVisible()
  expect(await offScreen(page, 'nav > *')).toEqual([])
})

test('BrandSplash: the wordmark is on screen', async ({ page }) => {
  for (const big of [false, true]) {
    await (big ? openLarge : openStory)(page, 'feedback-brandsplash--default')
    // The possessive fades in once the halves are apart: measure the final frame.
    await expect(page.locator('[data-possessive]')).toHaveCSS('opacity', '1')
    expect(await offScreen(page, '[data-wordmark] span')).toEqual([])
  }
})

test('StickyActionBar: long actions stay inside the bar', async ({ page }) => {
  await openLarge(page, 'layout-stickyactionbar--many-actions')
  await expect(page.getByRole('button', { name: 'Save and continue' })).toBeVisible()
  expect(await offScreen(page, '[data-testid=scroller] button')).toEqual([])
  const clipped = await page
    .locator('[data-testid=scroller] button')
    .evaluateAll((buttons) =>
      buttons
        .filter((button) => button.scrollHeight > button.clientHeight + 1)
        .map((button) => button.textContent),
    )
  expect(clipped).toEqual([])
})
