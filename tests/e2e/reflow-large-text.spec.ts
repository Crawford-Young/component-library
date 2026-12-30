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

/** A part is one line tall when its box is less than this many times its font size. */
const ONE_LINE = 1.5

for (const width of [1280, 390, 320]) {
  test(`BrandSplash: each wordmark part is on screen on one line at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: PHONE.height })
    for (const big of [false, true]) {
      await (big ? openLarge : openStory)(page, 'feedback-brandsplash--default')
      // The possessive fades in once the halves are apart: measure the final frame.
      await expect(page.locator('[data-possessive]')).toHaveCSS('opacity', '1')
      const wrapped = await page
        .locator('[data-wordmark] span')
        .evaluateAll(
          (parts, limit) =>
            parts
              .filter(
                (part) =>
                  part.children.length === 0 &&
                  part.getBoundingClientRect().height >
                    limit * Number.parseFloat(getComputedStyle(part).fontSize),
              )
              .map((part) => part.textContent),
          ONE_LINE,
        )
      expect(wrapped).toEqual([])
      if (width === PHONE.width) expect(await offScreen(page, '[data-wordmark] span')).toEqual([])
    }
  })
}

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

test('StickyActionBar: only direct buttons and links are restyled', async ({ page }) => {
  await openStory(page, 'layout-stickyactionbar--inner-scroll')
  const bar = page.getByTestId('scroller').locator('> div').last()
  await bar.evaluate((element) => {
    element.insertAdjacentHTML(
      'afterbegin',
      '<span data-probe class="min-w-0 flex-1 truncate text-left">a-long-file-name.pdf</span><div data-probe>3 items</div><a data-probe href="#x">Terms</a>',
    )
  })
  const styles = await bar.locator('> [data-probe]').evaluateAll((elements) =>
    elements.map((element) => {
      const { textAlign, whiteSpace } = getComputedStyle(element)
      return `${element.tagName} ${textAlign} ${whiteSpace}`
    }),
  )
  expect(styles).toEqual(['SPAN left nowrap', 'DIV start normal', 'A center normal'])
})

/** The pills list's height on main: 40px, the triggers reaching into its padding. */
const PILLS_HEIGHT = 40

test('Tabs pills: the list is 40px tall and grows with large text', async ({ page }) => {
  await openStory(page, 'navigation-tabs--pills')
  const list = page.getByRole('tablist')
  const height = async (): Promise<number> => (await list.boundingBox())!.height
  expect(await height()).toBe(PILLS_HEIGHT)
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  const grown = await height()
  const tab = (await page.getByRole('tab').first().boundingBox())!
  expect(grown).toBeGreaterThanOrEqual(tab.height)
  expect(grown).toBeGreaterThan(PILLS_HEIGHT)
})

for (const variant of ['default', 'pills'] as const) {
  test(`Tabs ${variant}: a list set to overflow-x-auto scrolls on one row`, async ({ page }) => {
    await openStory(page, `navigation-tabs--${variant}`)
    const list = page.getByRole('tablist')
    const layout = await list.evaluate((element) => {
      element.classList.add('justify-start', 'overflow-x-auto')
      element.style.width = '150px'
      const tabs = [...element.querySelectorAll<HTMLElement>('[role=tab]')]
      return {
        rows: new Set(tabs.map((tab) => tab.offsetTop)).size,
        scrolls: element.scrollWidth > element.clientWidth,
      }
    })
    expect(layout).toEqual({ rows: 1, scrolls: true })
  })
}
