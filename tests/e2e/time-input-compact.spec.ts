import { devices, expect, test, type Page } from '@playwright/test'
import { openStory } from './story'
import { axeWithTargetSize, expectTargetSizeMeasured } from './target-size'

/*
 * #249: at a 390px viewport (16px page gutters, a compact Card's 16px padding) the TimeInput must
 * fit the card body. `compact` fits on one row; `md` wraps.
 */
const STORY = 'ui-timeinput--compact'
const PHONE = { width: 390, height: 844 }
const MIN_TARGET_PX = 24
const COARSE_MIN_HEIGHT = 44

interface Fit {
  readonly contentRight: number
  readonly bodyRight: number
  readonly scrollWidth: number
  readonly clientWidth: number
}

async function fit(page: Page): Promise<Fit> {
  return page.evaluate(() => {
    const body = document.querySelector('[data-testid="phone-card-body"]')!
    // The rightmost button: flex items shrink, so a group's own box can sit inside the column
    // while the buttons in it spill out.
    const rights = [...body.querySelectorAll('button')].map((b) => b.getBoundingClientRect().right)
    const r = { right: Math.max(...rights) }
    return {
      contentRight: r.right,
      bodyRight: body.getBoundingClientRect().right,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }
  })
}

for (const { theme, background } of [
  { theme: 'dark', background: '09090b' },
  { theme: 'light', background: 'ffffff' },
] as const) {
  test.describe(`TimeInput compact on a phone (${theme})`, () => {
    test.use({ viewport: PHONE })

    test('compact fits inside the padded column', async ({ page }) => {
      await openStory(page, STORY, { background })
      const f = await fit(page)
      expect(f.contentRight).toBeLessThanOrEqual(f.bodyRight)
      expect(f.scrollWidth).toBeLessThanOrEqual(f.clientWidth)
    })

    test('the form size wraps inside the same column', async ({ page }) => {
      await openStory(page, STORY, { background, query: '&args=size:md' })
      const f = await fit(page)
      expect(f.contentRight).toBeLessThanOrEqual(f.bodyRight)
      const hour = (await page.getByRole('button', { name: 'Decrement hour' }).boundingBox())!
      const pm = (await page.getByRole('button', { name: 'PM' }).boundingBox())!
      expect(pm.y).toBeGreaterThanOrEqual(hour.y + hour.height)
    })

    test('compact buttons are at least 24px wide and tall', async ({ page }) => {
      await openStory(page, STORY, { background })
      const boxes = await page.$$eval('#storybook-root button', (els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect()
          return { name: el.getAttribute('aria-label'), w: r.width, h: r.height }
        }),
      )
      expect(boxes).toHaveLength(6)
      for (const b of boxes) {
        expect(b.w, `${b.name} width`).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.h, `${b.name} height`).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      }
    })

    test('compact passes axe target-size', async ({ page }) => {
      await openStory(page, STORY, { background })
      const results = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(results.violations).toEqual([])
      expectTargetSizeMeasured(results)
    })
  })
}

test('compact buttons are 44px tall on a coarse pointer and still fit', async ({
  browser,
  baseURL,
}) => {
  const { defaultBrowserType: _browserType, ...phone } = devices['Pixel 7']
  const context = await browser.newContext({
    ...phone,
    viewport: PHONE,
    baseURL,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  await openStory(page, STORY)
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  const heights = await page.$$eval('#storybook-root button', (els) =>
    els.map((el) => el.getBoundingClientRect().height),
  )
  expect(heights).toHaveLength(6)
  for (const h of heights) expect(h).toBeGreaterThanOrEqual(COARSE_MIN_HEIGHT)
  const f = await fit(page)
  expect(f.contentRight).toBeLessThanOrEqual(f.bodyRight)
  await context.close()
})
