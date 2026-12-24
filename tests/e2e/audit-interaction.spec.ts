import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { AA_NON_TEXT, contrast } from './contrast'
import { paintOf, type Rgb } from './paint'
import { openStory } from './story'

/*
 * Interaction fixes measured in a real browser: the navigation menu's focus rings, pagination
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

/** Opens a story in one theme, on that theme's own page background. */
async function openThemed(page: Page, id: string, theme: (typeof THEMES)[number]): Promise<void> {
  await openStory(page, id, theme)
  const ring = (): Promise<string> =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ring'))
  if (theme.brand) {
    const defaultRing = await ring()
    // Storybook only loads the default theme; the brand's stylesheet is not on the page yet.
    await page.addStyleTag({ path: 'src/styles/themes/carsickyak.css' })
    await page.evaluate((brand) => document.documentElement.classList.add(brand), theme.brand)
    expect(await ring(), 'the brand theme is not applied').not.toBe(defaultRing)
  }
  // Inline, to beat Storybook's own `!important`.
  await page.evaluate(() =>
    document.body.style.setProperty('background', 'rgb(var(--background))', 'important'),
  )
}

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

interface Ring {
  readonly color: Rgb
  readonly inset: boolean
}

/** The box-shadow ring an element draws (a visible, non-zero spread), or null. */
function ringOf(el: Locator): Promise<Ring | null> {
  return el.evaluate((node) => {
    const ring = getComputedStyle(node)
      .boxShadow.split(/,(?![^(]*\))/)
      .map((s) => s.trim())
      .find((s) => /0px 0px 0px [1-9][\d.]*px( inset)?$/.test(s) && !/, 0\)/.test(s))
    if (!ring) return null
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    ctx.fillStyle = ring.replace(/( -?[\d.]+px){4}( inset)?$/, '')
    ctx.fillRect(0, 0, 1, 1)
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
    return { color: [r!, g!, b!] as const, inset: ring.endsWith('inset') }
  })
}

/** Sides of `el` that an ancestor's overflow cuts off; an inset ring is whole when none are. */
function cutSides(el: Locator): Promise<string[]> {
  return el.evaluate((node) => {
    const box = node.getBoundingClientRect()
    const cut = new Set<string>()
    for (let up = node.parentElement; up && up !== document.body; up = up.parentElement) {
      const style = getComputedStyle(up)
      if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
      const outer = up.getBoundingClientRect()
      const left = outer.left + up.clientLeft
      const top = outer.top + up.clientTop
      if (box.left < left) cut.add('left')
      if (box.top < top) cut.add('top')
      if (box.right > left + up.clientWidth) cut.add('right')
      if (box.bottom > top + up.clientHeight) cut.add('bottom')
    }
    return Array.from(cut)
  })
}

/** A focused link's inset ring: 3:1 against its focus fill and the surface around it, uncut. */
async function expectLinkRing(link: Locator): Promise<void> {
  await expect(link).toBeFocused()
  const ring = await ringOf(link)
  expect(ring, 'no ring drawn').not.toBeNull()
  expect(ring!.inset).toBe(true)
  const fill = (await paintOf(link)).fill
  const surface = (await paintOf(link.locator('..'))).fill
  expect(contrast(ring!.color, fill), 'against the focus fill').toBeGreaterThanOrEqual(AA_NON_TEXT)
  expect(contrast(ring!.color, surface), 'against the surface').toBeGreaterThanOrEqual(AA_NON_TEXT)
  await expect.poll(() => cutSides(link)).toEqual([])
}

test.describe('NavigationMenuLink focus ring', () => {
  const STORY = 'navigation-navigationmenu--default'

  for (const theme of THEMES) {
    test(`top-level link, ${theme.name}`, async ({ page }) => {
      await openThemed(page, STORY, theme)
      for (let stop = 0; stop < 3; stop++) await page.keyboard.press('Tab')
      await expectLinkRing(page.getByRole('link', { name: 'Documentation' }))
    })

    test(`links in an open panel, ${theme.name}`, async ({ page }) => {
      await openThemed(page, STORY, theme)
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter')
      const featured = page.getByRole('link', { name: /@crawfordyoung\/ui/ })
      await expect(featured).toBeVisible()
      await page.keyboard.press('Tab')
      await expectLinkRing(featured)
      await page.keyboard.press('Tab')
      await expectLinkRing(page.getByRole('link', { name: /^Installation/ }))
    })
  }

  test('a mouse click draws no ring', async ({ page }) => {
    await openStory(page, STORY)
    await page.evaluate(() =>
      document.addEventListener('click', (event) => event.preventDefault(), true),
    )
    const link = page.getByRole('link', { name: 'Documentation' })
    await link.click()
    await expect(link).toBeFocused()
    await expect(link).toHaveCSS('box-shadow', 'none')
  })
})

test.describe('NavigationMenu trigger focus ring', () => {
  for (const theme of THEMES) {
    test(`keyboard focus shows a 3:1 ring, ${theme.name}`, async ({ page }) => {
      await openThemed(page, 'navigation-navigationmenu--default', theme)
      const trigger = page.getByRole('button', { name: 'Getting started' })
      await page.keyboard.press('Tab')
      await expect(trigger).toBeFocused()

      const ring = await ringOf(trigger)
      expect(ring, 'no ring drawn').not.toBeNull()
      for (const el of [trigger, trigger.locator('..')]) {
        const { fill } = await paintOf(el)
        expect(contrast(ring!.color, fill)).toBeGreaterThanOrEqual(AA_NON_TEXT)
      }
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
  for (const id of ['default', 'many-pages']) {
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
  /**
   * Height with a mouse, which must not change. Left out where the system font sets it (a native
   * select): then the control must be exactly as tall as it is with no minimum height.
   */
  readonly fineHeight?: number
  /** On a phone it must stay as wide as its content: narrower clips the chosen value. */
  readonly keepsContentWidth?: boolean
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
    keepsContentWidth: true,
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
        const control = target.find(page)
        const box = await size(control)
        expect(box.height).toBeGreaterThanOrEqual(COARSE_MIN)
        expect(box.width).toBeGreaterThanOrEqual(COARSE_MIN)
        if (target.keepsContentWidth) {
          const contentWidth = await control.evaluate((el) => {
            const free = el.cloneNode(true) as HTMLElement
            Object.assign(free.style, { position: 'absolute', maxWidth: 'none' })
            free.style.width = 'max-content'
            document.body.append(free)
            const { width } = free.getBoundingClientRect()
            free.remove()
            return width
          })
          expect(box.width).toBeGreaterThanOrEqual(contentWidth - 0.5)
        }
      })
    })

    test(`${target.name} keeps its size with a mouse`, async ({ page }) => {
      await openStory(page, target.id)
      await target.open?.(page)
      const control = target.find(page)
      const { height } = await size(control)
      if (target.fineHeight !== undefined) {
        expect(height).toBe(target.fineHeight)
        return
      }
      await control.evaluate((el) => {
        ;(el as HTMLElement).style.minHeight = '0'
      })
      expect(height).toBe((await size(control)).height)
      expect(height).toBeLessThan(COARSE_MIN)
    })
  }
})
