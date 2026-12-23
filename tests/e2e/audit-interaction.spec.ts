import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { AA_NON_TEXT, contrast } from './contrast'
import { openStory } from './story'

/*
 * Interaction fixes measured in a real browser: the navigation trigger's focus ring, pagination
 * on a phone, CountUp following `to`, and 44px targets on a coarse pointer only.
 */

const COARSE_MIN = 44
const PHONE_WIDTH = 390
/** Longer than the `SlowCount` story's 3000ms count. */
const COUNT_DONE_MS = 4000

const THEMES = [
  { name: 'default light', background: 'ffffff', brand: '' },
  { name: 'default dark', background: '09090b', brand: '' },
  { name: 'CarsickYak light', background: 'ffffff', brand: 'theme-carsickyak' },
  { name: 'CarsickYak dark', background: '09090b', brand: 'theme-carsickyak' },
] as const

async function size(el: Locator): Promise<{ width: number; height: number }> {
  const box = await el.boundingBox()
  if (!box) throw new Error('element has no box')
  return { width: Math.round(box.width), height: Math.round(box.height) }
}

async function onPhone(
  browser: Browser,
  baseURL: string | undefined,
  run: (page: Page) => Promise<void>,
): Promise<void> {
  const { defaultBrowserType: _browserType, ...phone } = devices['Pixel 7']
  const context = await browser.newContext({
    ...phone,
    viewport: { width: PHONE_WIDTH, height: 844 },
    baseURL,
    reducedMotion: 'reduce',
  })
  const page = await context.newPage()
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  await run(page)
  await context.close()
}

test.describe('NavigationMenu trigger focus ring', () => {
  for (const theme of THEMES) {
    test(`keyboard focus shows a 3:1 ring, ${theme.name}`, async ({ page }) => {
      await openStory(page, 'navigation-navigationmenu--default', theme)
      await page.evaluate((brand) => {
        if (brand) document.documentElement.classList.add(brand)
      }, theme.brand)
      const trigger = page.getByRole('button', { name: 'Getting started' })
      await page.keyboard.press('Tab')
      await expect(trigger).toBeFocused()

      const read = await trigger.evaluate((node) => {
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const rgb = (color: string): number[] => {
          ctx.fillStyle = color
          ctx.fillRect(0, 0, 1, 1)
          return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
        }
        const shadows = getComputedStyle(node).boxShadow.split(/,(?![^(]*\))/)
        const ring = shadows.find(
          (s) => /0px 0px 0px [1-9][\d.]*px$/.test(s.trim()) && !/, 0\)/.test(s),
        )
        return {
          ring: ring ? rgb(ring.trim().replace(/( -?[\d.]+px){4}$/, '')) : null,
          page: rgb(getComputedStyle(document.body).backgroundColor),
        }
      })
      expect(read.ring, 'no ring drawn').not.toBeNull()
      expect(contrast(read.ring!, read.page)).toBeGreaterThanOrEqual(AA_NON_TEXT)
    })
  }

  test('a mouse click draws no ring', async ({ page }) => {
    await openStory(page, 'navigation-navigationmenu--default')
    const trigger = page.getByRole('button', { name: 'Getting started' })
    await trigger.click()
    await expect(trigger).toHaveCSS('box-shadow', 'none')
  })
})

test.describe('Pagination at phone width', () => {
  for (const id of ['default', 'first-page', 'many-pages']) {
    test(`${id} does not scroll the page sideways`, async ({ browser, baseURL }) => {
      await onPhone(browser, baseURL, async (page) => {
        await openStory(page, `navigation-pagination--${id}`)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE_WIDTH)
      })
    })
  }

  test('stays on one row where it fits', async ({ page }) => {
    await openStory(page, 'navigation-pagination--many-pages')
    const tops = await page
      .locator('#storybook-root li')
      .evaluateAll((items) => items.map((li) => li.getBoundingClientRect().top))
    expect(new Set(tops).size).toBe(1)
  })
})

test.describe('CountUp follows a later `to`', () => {
  const STORY = 'display-countup--slow-count'
  const root = (page: Page): Locator => page.locator('#storybook-root')
  const setTo = (page: Page, to: number): Promise<void> =>
    page.evaluate(
      ([storyId, value]) => {
        const channel = (
          window as unknown as {
            __STORYBOOK_ADDONS_CHANNEL__: { emit: (event: string, data: unknown) => void }
          }
        ).__STORYBOOK_ADDONS_CHANNEL__
        channel.emit('updateStoryArgs', { storyId, updatedArgs: { to: value } })
      },
      [STORY, to] as const,
    )

  test.describe('with motion', () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } })

    test('after the count has finished', async ({ page }) => {
      await openStory(page, STORY)
      await expect(root(page)).toHaveText('500', { timeout: COUNT_DONE_MS })
      await setTo(page, 900)
      await expect(root(page)).toHaveText('900')
    })

    test('while it is still counting', async ({ page }) => {
      await openStory(page, STORY)
      await expect(root(page)).not.toHaveText('500')
      await setTo(page, 900)
      await expect(root(page)).toHaveText('900')
      // Nothing left of the first count overwrites it.
      await page.waitForTimeout(COUNT_DONE_MS)
      await expect(root(page)).toHaveText('900')
    })
  })

  test('under reduced motion', async ({ page }) => {
    await openStory(page, STORY)
    await expect(root(page)).toHaveText('500')
    await setTo(page, 900)
    await expect(root(page)).toHaveText('900')
  })
})

interface Target {
  readonly name: string
  readonly id: string
  readonly find: (page: Page) => Locator
  readonly open?: (page: Page) => Promise<void>
  /** Height with a mouse, which must not change. */
  readonly fineHeight: number
  /** Narrowest it may get on a phone, where that is more than the target size. */
  readonly coarseWidth?: number
}

const targets: readonly Target[] = [
  {
    name: 'DataTable sort header',
    id: 'data-datatable--default',
    find: (page) => page.locator('#storybook-root th button').first(),
    fineHeight: 20,
  },
  {
    name: 'DataTable rows per page',
    id: 'data-datatable--with-page-size-selector',
    find: (page) => page.getByRole('combobox', { name: 'Rows per page' }),
    fineHeight: 29,
    // Its content width: narrower clips the chosen value.
    coarseWidth: 56,
  },
  {
    name: 'ActionConfirmCard deny reason',
    id: 'ui-actionconfirmcard--event',
    open: (page) => page.getByRole('button', { name: 'Deny' }).click(),
    find: (page) => page.getByRole('textbox', { name: 'Reason for denying' }),
    fineHeight: 34,
  },
]

test.describe('targets', () => {
  for (const target of targets) {
    test(`${target.name} is at least 44px on a coarse pointer`, async ({ browser, baseURL }) => {
      await onPhone(browser, baseURL, async (page) => {
        await openStory(page, target.id)
        await target.open?.(page)
        const box = await size(target.find(page))
        expect(box.height).toBeGreaterThanOrEqual(COARSE_MIN)
        expect(box.width).toBeGreaterThanOrEqual(target.coarseWidth ?? COARSE_MIN)
      })
    })

    test(`${target.name} keeps its size with a mouse`, async ({ page }) => {
      await openStory(page, target.id)
      await target.open?.(page)
      expect((await size(target.find(page))).height).toBe(target.fineHeight)
    })
  }
})
