import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * #649: small controls answer to a 24px target with a mouse and a 44px one with a finger. Both
 * are read as real hits (`elementFromPoint`), so an area that is drawn but covered, clipped or
 * taken by a neighbour fails.
 */

const FINE_MIN = 24
const COARSE_MIN = 44
/** Keeps the sampled corners inside the square rather than on its edge. */
const EDGE = 1

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

async function box(el: Locator): Promise<Box> {
  const found = await el.boundingBox()
  if (!found) throw new Error('element has no box')
  return found
}

/**
 * Points of a `size` target centred on the element that a press there would NOT give to it. The
 * corners are left out: a rounded button is not hit there. A circle is sampled inside its circle.
 */
function missedPoints(el: Locator, size: number): Promise<string[]> {
  return el.evaluate(
    (node, { size, edge }) => {
      const rect = node.getBoundingClientRect()
      const drawnRound = Number.parseFloat(getComputedStyle(node).borderTopLeftRadius)
      const round =
        getComputedStyle(node, '::before').content === 'none' && drawnRound >= rect.width / 2
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      const reach = size / 2 - edge
      const steps = [-reach, -reach / 2, 0, reach / 2, reach]
      return steps.flatMap((dy) =>
        steps.flatMap((dx) => {
          if (Math.hypot(dx, dy) > (round ? reach : reach * 1.2)) return []
          const hit = document.elementFromPoint(x + dx, y + dy)
          return hit && node.contains(hit)
            ? []
            : [`${dx},${dy} -> ${hit?.tagName ?? 'nothing'} ${hit?.textContent?.slice(0, 20)}`]
        }),
      )
    },
    { size, edge: EDGE },
  )
}

async function withFinger(
  browser: Browser,
  baseURL: string | undefined,
  run: (page: Page) => Promise<void>,
): Promise<void> {
  const { defaultBrowserType: _browserType, ...phone } = devices['Pixel 7']
  const context = await browser.newContext({ ...phone, baseURL, reducedMotion: 'reduce' })
  const page = await context.newPage()
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  await run(page)
  await context.close()
}

interface Target {
  readonly name: string
  readonly id: string
  readonly find: (page: Page) => Locator
  readonly open?: (page: Page) => Promise<void>
  /** Box on a fine pointer, which must not grow. Omitted where the fine box itself grew to 24px. */
  readonly fine?: Partial<Pick<Box, 'width' | 'height'>>
}

const openSheet = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: /open right sheet/i }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

const targets: readonly Target[] = [
  {
    name: 'Sheet close',
    id: 'overlays-sheet--default',
    open: openSheet,
    find: (page) => page.getByRole('dialog').getByRole('button', { name: 'Close' }).last(),
  },
  {
    name: 'DataTable expander',
    id: 'data-datatable--tree-rows',
    find: (page) => page.getByRole('button', { name: /^(expand|collapse) (?!all)/i }),
  },
  {
    name: 'DataTable expand all',
    id: 'data-datatable--tree-rows',
    find: (page) => page.getByRole('button', { name: /^(expand|collapse) all$/i }),
  },
  {
    name: 'ActionConfirmCard confirm and deny',
    id: 'ui-actionconfirmcard--pending',
    find: (page) => page.getByRole('button', { name: /^(confirm|deny)$/i }),
    fine: { width: 32, height: 32 },
  },
  {
    name: 'ActionConfirmCard cancel and send',
    id: 'ui-actionconfirmcard--pending',
    open: (page) => page.getByRole('button', { name: 'Deny' }).click(),
    find: (page) => page.getByRole('button', { name: /^(cancel|send)$/i }),
    fine: { height: 24 },
  },
  {
    name: 'ChatPanel close',
    id: 'overlays-chatpanel--with-actions',
    find: (page) => page.getByRole('button', { name: 'Close panel' }),
    fine: { width: 36, height: 36 },
  },
  {
    name: 'PaginationControl',
    id: 'data-paginationcontrol--many-pages',
    find: (page) => page.locator('nav button:enabled'),
    fine: { width: 36, height: 36 },
  },
  {
    name: 'SidebarItem',
    id: 'layout-sidebar--with-active-item',
    find: (page) => page.getByRole('navigation').getByRole('link'),
    fine: { height: 36 },
  },
  {
    name: 'NumberInput steppers',
    id: 'inputs-numberinput--default',
    find: (page) => page.getByRole('button', { name: /^(decrement|increment)$/i }),
    fine: { height: 38 },
  },
]

async function each(el: Locator): Promise<Locator[]> {
  await expect(el.first()).toBeVisible()
  return el.all()
}

for (const target of targets) {
  test(`${target.name}: a finger gets ${COARSE_MIN}px`, async ({ browser, baseURL }) => {
    await withFinger(browser, baseURL, async (page) => {
      await openStory(page, target.id)
      await target.open?.(page)
      for (const el of await each(target.find(page))) {
        await el.scrollIntoViewIfNeeded()
        expect(await missedPoints(el, COARSE_MIN)).toEqual([])
      }
    })
  })

  test(`${target.name}: a mouse gets ${FINE_MIN}px and no bigger layout`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openStory(page, target.id)
    await target.open?.(page)
    for (const el of await each(target.find(page))) {
      expect(await missedPoints(el, FINE_MIN)).toEqual([])
      const { width, height } = await box(el)
      expect(width).toBeGreaterThanOrEqual(FINE_MIN)
      expect(height).toBeGreaterThanOrEqual(FINE_MIN)
      if (target.fine?.width) expect(width).toBe(target.fine.width)
      if (target.fine?.height) expect(height).toBe(target.fine.height)
    }
  })
}

test('SidebarItem: a collapsed item is still 44px wide to a finger', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, 'layout-sidebar--with-active-item')
    const expand = page.getByRole('button', { name: 'Expand sidebar' })
    // Below `md` an uncontrolled sidebar starts collapsed.
    await expect(expand).toBeVisible()
    for (const el of await each(page.getByRole('navigation').getByRole('link'))) {
      expect(await missedPoints(el, COARSE_MIN)).toEqual([])
    }
  })
})

test('NumberInput: a narrow one still shows its value to a finger', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, 'inputs-numberinput--default')
    const input = page.getByRole('spinbutton').first()
    await input.fill('125')
    const fits = await input.evaluate((el: HTMLInputElement) => {
      el.parentElement!.style.width = '80px'
      return el.scrollWidth <= el.clientWidth && el.clientWidth > 0
    })
    expect(fits).toBe(true)
  })
})

test('PaginationControl: nothing runs off a phone', async ({ browser, baseURL }) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, 'data-paginationcontrol--many-pages')
    const { width } = page.viewportSize() ?? { width: 0 }
    for (const el of await each(page.locator('nav button'))) {
      const found = await box(el)
      expect(found.x).toBeGreaterThanOrEqual(0)
      expect(found.x + found.width).toBeLessThanOrEqual(width)
    }
  })
})

test('DataTable expander: the icon stays put and rows keep their height', async ({ page }) => {
  await openStory(page, 'data-datatable--tree-rows')
  const expander = page.getByRole('button', { name: /^(expand|collapse) (?!all)/i }).first()
  await expect(expander).toBeVisible()
  const cell = await box(page.locator('#storybook-root tbody td').first())
  const icon = await box(expander.locator('svg'))
  // The cell's 0.75rem side padding, then the icon: where it was before the button grew around it.
  expect(icon.x - cell.x).toBe(12)
  expect(icon.width).toBe(16)
  const rows = await page
    .locator('#storybook-root tbody tr')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))
  expect(Math.max(...rows)).toBeLessThanOrEqual(53)
})

const DENSE = 'display-agentnodering--dense'
/** Two dots with 48px between centres: far enough apart for a whole 44px area each. */
const DENSE_APART = 'display-agentnodering--dense-selected'
const dots = (page: Page, size: number): Locator => page.locator(`[data-row-size="${size}"] button`)

test.describe('dense AgentNodeRing', () => {
  for (const size of [12, 24]) {
    test(`${size}px dots: a mouse gets ${FINE_MIN}px, a finger never hits the neighbour`, async ({
      page,
      browser,
      baseURL,
    }) => {
      const check = async (on: Page): Promise<void> => {
        await openStory(on, DENSE)
        for (const el of await each(dots(on, size))) {
          // The story's spacing is under 44px, so finger areas overlap: each dot still keeps the
          // 24px around its own centre.
          expect(await missedPoints(el, FINE_MIN)).toEqual([])
          // Neither the layout box nor the drawn dot grows.
          const root = await box(el)
          expect([root.width, root.height]).toEqual([size, size])
          const dot = await box(el.locator('[data-slot="dot"]'))
          expect([dot.x, dot.width, dot.height]).toEqual([root.x, size, size])
        }
      }
      await check(page)
      await withFinger(browser, baseURL, check)
    })
  }

  test(`dots ${COARSE_MIN}px or more apart each give a finger ${COARSE_MIN}px`, async ({
    browser,
    baseURL,
  }) => {
    await withFinger(browser, baseURL, async (page) => {
      await openStory(page, DENSE_APART)
      for (const el of await each(page.locator('#storybook-root button'))) {
        expect(await missedPoints(el, COARSE_MIN)).toEqual([])
      }
    })
  })

  test('between two dots at the story spacing every press goes to one of them', async ({
    browser,
    baseURL,
  }) => {
    await withFinger(browser, baseURL, async (page) => {
      await openStory(page, DENSE)
      const [first, second] = await each(dots(page, 12))
      const a = await box(first)
      const b = await box(second)
      expect(b.x - a.x).toBe(36)
      const owners = await first.evaluate((node, gap) => {
        const next = node.nextElementSibling
        const rect = node.getBoundingClientRect()
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        return Array.from({ length: gap + 1 }, (_, dx) => {
          const hit = document.elementFromPoint(x + dx, y)
          return node.contains(hit) ? 'first' : next?.contains(hit) ? 'second' : 'neither'
        })
      }, b.x - a.x)
      expect(new Set(owners)).toEqual(new Set(['first', 'second']))
      // One hand-over, not a mix: a press left of it is the first dot, right of it the second.
      expect(owners.lastIndexOf('first')).toBeLessThan(owners.indexOf('second'))
    })
  })

  test('a static dot has no hit area beyond its own box', async ({ browser, baseURL }) => {
    await withFinger(browser, baseURL, async (page) => {
      await openStory(page, 'display-agentnodering--static')
      const el = page.locator('[role="group"][data-size="dense"]').first()
      await expect(el).toBeVisible()
      expect(await el.evaluate((node) => getComputedStyle(node, '::before').content)).toBe('none')
      expect((await missedPoints(el, FINE_MIN)).length).toBeGreaterThan(0)
    })
  })
})
