import { expect, test, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'
import { openStory } from './story'

/*
 * #649: keyboard focus shows a ring on the shell and form controls, whole (no `overflow` parent
 * cuts it), and the controls that ringed on any focus no longer do after a mouse click.
 */

const THEMES = [
  ['light', 'ffffff'],
  ['dark', '09090b'],
] as const

interface Ring {
  /** A box-shadow with a visible, non-zero spread is drawn. */
  readonly drawn: boolean
  /** Sides on which an ancestor's overflow cuts the ring. */
  readonly clipped: readonly string[]
  readonly outlineStyle: string
}

/** The focus ring as computed: whether it is drawn, and whether any ancestor clips it. */
function readRing(el: Locator): Promise<Ring> {
  return el.evaluate((node) => {
    const style = getComputedStyle(node)
    // Chromium serialises each shadow as `<colour> <x> <y> <blur> <spread>[ inset]`.
    const shadows = style.boxShadow === 'none' ? [] : style.boxShadow.split(/,(?![^(]*\))/)
    const parsed = shadows
      .map((shadow) => ({
        spread: Number.parseFloat(shadow.trim().match(/(-?[\d.]+)px(?: inset)?$/)?.[1] ?? '0'),
        inset: shadow.includes('inset'),
        transparent: /rgba\(\d+, \d+, \d+, 0\)/.test(shadow),
      }))
      .filter((shadow) => shadow.spread > 0 && !shadow.transparent)
    const reach = Math.max(0, ...parsed.filter((s) => !s.inset).map((s) => s.spread))
    const box = node.getBoundingClientRect()
    const clipped = new Set<string>()
    for (let up = node.parentElement; up && up !== document.body; up = up.parentElement) {
      const overflow = getComputedStyle(up)
      if (overflow.overflowX === 'visible' && overflow.overflowY === 'visible') continue
      const outer = up.getBoundingClientRect()
      const left = outer.left + up.clientLeft
      const top = outer.top + up.clientTop
      if (box.left - reach < left) clipped.add('left')
      if (box.top - reach < top) clipped.add('top')
      if (box.right + reach > left + up.clientWidth) clipped.add('right')
      if (box.bottom + reach > top + up.clientHeight) clipped.add('bottom')
    }
    return {
      drawn: parsed.length > 0,
      clipped: Array.from(clipped),
      outlineStyle: style.outlineStyle,
    }
  })
}

interface Target {
  readonly name: string
  readonly id: string
  readonly prepare?: (page: Page) => Promise<void>
  readonly target: (page: Page) => Locator
}

const openMonthMenu = async (page: Page): Promise<void> => {
  await page.locator('#storybook-root button').first().click()
  await monthMenu(page).click()
}
const monthMenu = (page: Page): Locator =>
  page.getByRole('button', { name: 'Choose the Month', exact: true })

const targets: readonly Target[] = [
  {
    name: 'SidebarItem',
    id: 'layout-sidebar--with-active-item',
    target: (page) => page.getByRole('navigation').locator('a:not([aria-current])').first(),
  },
  {
    name: 'SidebarItem, active',
    id: 'layout-sidebar--with-active-item',
    target: (page) => page.getByRole('navigation').locator('a[aria-current]'),
  },
  {
    name: 'SidebarItem, last',
    id: 'layout-sidebar--with-active-item',
    target: (page) => page.getByRole('navigation').locator('a').last(),
  },
  {
    name: 'Sidebar toggle',
    id: 'layout-sidebar--with-active-item',
    target: (page) => page.getByRole('button', { name: 'Collapse sidebar' }),
  },
  {
    name: 'SidebarBrand link',
    id: 'layout-sidebarbrand--default',
    target: (page) => page.locator('aside a').first(),
  },
  {
    name: 'DatePicker month dropdown',
    id: 'inputs-datepicker--default',
    prepare: async (page) => {
      await page.locator('#storybook-root button').first().click()
    },
    target: monthMenu,
  },
  {
    name: 'DatePicker current month option',
    id: 'inputs-datepicker--default',
    prepare: openMonthMenu,
    target: (page) => page.locator('button[aria-current="true"]'),
  },
  {
    name: 'DatePicker last month option',
    id: 'inputs-datepicker--default',
    prepare: openMonthMenu,
    target: (page) => page.getByRole('button', { name: 'December', exact: true }),
  },
  {
    name: 'NumberInput decrement',
    id: 'inputs-numberinput--default',
    target: (page) => page.getByRole('button', { name: 'Decrement' }),
  },
  {
    name: 'NumberInput increment',
    id: 'inputs-numberinput--default',
    target: (page) => page.getByRole('button', { name: 'Increment' }),
  },
]

for (const { name, id, prepare, target } of targets) {
  for (const [theme, background] of THEMES) {
    test(`${name}: keyboard focus draws a whole ring (${theme})`, async ({ page }) => {
      await openStory(page, id, { background })
      await prepare?.(page)
      const el = target(page)
      expect((await readRing(el)).drawn, 'at rest').toBe(false)
      await tabOnto(page, el)
      expect(await readRing(el)).toEqual({ drawn: true, clipped: [], outlineStyle: 'solid' })
    })
  }
}

interface Clicked {
  readonly name: string
  readonly id: string
  readonly target: (page: Page) => Locator
}

// None of these navigates or unmounts on click, so focus stays on the clicked element.
const clicked: readonly Clicked[] = [
  {
    name: 'PaginationLink',
    id: 'navigation-pagination--default',
    target: (page) => page.locator('#storybook-root a:not([aria-current])').nth(1),
  },
]

for (const { name, id, target } of clicked) {
  test(`${name}: a mouse click draws no ring, Tab does`, async ({ page }) => {
    await openStory(page, id)
    const el = target(page)
    await el.click()
    await expect(el).toBeFocused()
    expect((await readRing(el)).drawn).toBe(false)
    await tabOnto(page, el)
    expect((await readRing(el)).drawn).toBe(true)
  })
}

test('Sheet: a mouse open leaves no ring on the close button, the keyboard shows it', async ({
  page,
}) => {
  await openStory(page, 'overlays-sheet--default')
  const close = page.getByRole('dialog').getByRole('button', { name: 'Close' })
  await page.locator('#storybook-root button').first().click()
  await expect(close).toBeVisible()
  await close.focus()
  // Scripted focus after a mouse press is not `:focus-visible`.
  expect(await close.evaluate((el) => el.matches(':focus-visible'))).toBe(false)
  expect((await readRing(close)).drawn).toBe(false)
  await tabOnto(page, close)
  expect((await readRing(close)).drawn).toBe(true)
})

test.describe('Select trigger', () => {
  test('refocused after a mouse pick shows no ring', async ({ page }) => {
    await openStory(page, 'inputs-select--default')
    const trigger = page.getByRole('combobox')
    await trigger.click()
    await page.getByRole('option').nth(1).click()
    await expect(trigger).toBeFocused()
    expect((await readRing(trigger)).drawn).toBe(false)
  })

  test('refocused after a keyboard pick shows the ring', async ({ page }) => {
    await openStory(page, 'inputs-select--default')
    const trigger = page.getByRole('combobox')
    await tabOnto(page, trigger)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('option').first()).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(trigger).toBeFocused()
    const ring = await readRing(trigger)
    expect(ring.drawn).toBe(true)
    expect(ring.outlineStyle).toBe('solid')
  })
})

test('text-like fields keep their ring on a mouse click', async ({ page }) => {
  await openStory(page, 'ui-actionconfirmcard--pending')
  await page.getByRole('button', { name: /deny/i }).first().click()
  const reason = page.getByRole('textbox', { name: 'Reason for denying' })
  await reason.click()
  expect((await readRing(reason)).drawn).toBe(true)
})

test.describe('forced colours', () => {
  test.use({ forcedColors: 'active' })

  const restyled: readonly Target[] = [
    ...targets,
    {
      name: 'Select trigger',
      id: 'inputs-select--default',
      target: (page) => page.getByRole('combobox'),
    },
    {
      name: 'PaginationLink',
      id: 'navigation-pagination--default',
      target: (page) => page.locator('#storybook-root a:not([aria-current])').nth(1),
    },
    {
      name: 'DataTable rows per page',
      id: 'data-datatable--with-page-size-selector',
      target: (page) => page.getByRole('combobox', { name: 'Rows per page' }),
    },
    {
      name: 'Sheet close',
      id: 'overlays-sheet--default',
      prepare: (page) => page.locator('#storybook-root button').first().click(),
      target: (page) => page.getByRole('dialog').getByRole('button', { name: 'Close' }),
    },
  ]

  for (const { name, id, prepare, target } of restyled) {
    test(`${name}: keyboard focus keeps a painted outline`, async ({ page }) => {
      await openStory(page, id)
      await prepare?.(page)
      const el = target(page)
      await tabOnto(page, el)
      const outline = await el.evaluate((node) => {
        const style = getComputedStyle(node)
        return { style: style.outlineStyle, width: style.outlineWidth }
      })
      expect(outline).toEqual({ style: 'solid', width: '2px' })
    })
  }
})
