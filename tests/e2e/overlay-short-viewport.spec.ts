import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

// Overlays on a short or narrow screen, and at 200% text: layout only exists in a browser.
const SHORT_PHONE = { width: 320, height: 480 }
const POPOVER_PHONE = { width: 390, height: 400 }
/** Sub-pixel rounding. */
const TOLERANCE = 1

const largeText = (page: Page): Promise<void> =>
  page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })

/**
 * Scrolls `target` into view as a user could (only `auto` / `scroll` boxes move, never `hidden`
 * ones), then expects all of it to be inside the screen and every box that clips it.
 */
async function expectReachable(target: Locator): Promise<void> {
  await expect(target).toBeVisible()
  const cut = (): Promise<number> =>
    target.evaluate((element) => {
      const ancestors: HTMLElement[] = []
      for (let node = element.parentElement; node; node = node.parentElement) ancestors.push(node)
      for (const node of ancestors) {
        if (!['auto', 'scroll'].includes(getComputedStyle(node).overflowY)) continue
        const box = node.getBoundingClientRect()
        const own = element.getBoundingClientRect()
        if (own.bottom > box.bottom) node.scrollTop += own.bottom - box.bottom
        if (element.getBoundingClientRect().top < box.top)
          node.scrollTop -= box.top - element.getBoundingClientRect().top
      }
      const own = element.getBoundingClientRect()
      let [left, top, right, bottom] = [0, 0, innerWidth, innerHeight]
      for (const node of ancestors) {
        if (node === document.body || node === document.documentElement) continue
        if (getComputedStyle(node).overflowY === 'visible') continue
        const box = node.getBoundingClientRect()
        left = Math.max(left, box.left)
        top = Math.max(top, box.top)
        right = Math.min(right, box.right)
        bottom = Math.min(bottom, box.bottom)
      }
      return Math.max(left - own.left, top - own.top, own.right - right, own.bottom - bottom)
    })
  // Polled: the opening animation and a late font size both move the box.
  await expect.poll(cut).toBeLessThanOrEqual(TOLERANCE)
}

/** How many elements inside `root` (itself included) scroll vertically. */
const scrollerCount = (root: Locator): Promise<number> =>
  root.evaluate(
    (el) =>
      [el, ...el.querySelectorAll('*')].filter(
        (node) =>
          node.scrollHeight > node.clientHeight + 1 &&
          ['auto', 'scroll'].includes(getComputedStyle(node).overflowY),
      ).length,
  )

test('CommandDialog: on a short screen only the list scrolls, and it stays on screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 300 })
  await openStory(page, 'menus-command--in-dialog')
  const dialog = page.getByRole('dialog')
  await expectReachable(dialog.getByRole('combobox'))
  await expectReachable(dialog.getByRole('listbox'))
  await expectReachable(dialog.getByRole('option', { name: 'Command 12' }))
  expect(await scrollerCount(dialog)).toBe(1)
})

test('FormDialog: header, fields and footer can all be reached at 320x480 and 200% text', async ({
  page,
}) => {
  await page.setViewportSize(SHORT_PHONE)
  await openStory(page, 'dialogs-formdialog--default')
  await largeText(page)
  const dialog = page.getByRole('dialog')
  await expectReachable(dialog.getByRole('button', { name: 'Save' }))
  await expectReachable(dialog.getByRole('button', { name: 'Cancel' }))
  await expectReachable(dialog.getByRole('textbox', { name: 'Notes' }))
  await expectReachable(dialog.getByRole('heading'))
  expect(await scrollerCount(dialog)).toBe(1)
})

test('Popover: fits the screen and scrolls at 200% text', async ({ page }) => {
  await page.setViewportSize(POPOVER_PHONE)
  await openStory(page, 'overlays-popover--default')
  await largeText(page)
  await page.getByRole('button', { name: 'Open popover' }).click()
  const popover = page.getByRole('dialog')
  await expect
    .poll(async () => {
      const box = (await popover.boundingBox())!
      return box.x >= 0 && box.x + box.width <= POPOVER_PHONE.width
    })
    .toBe(true)
  await expectReachable(popover.getByText('This is the popover body content.'))
})

/** Room for a trigger low on the screen: less below it than above. */
const LOW = { width: 800, height: 640 }

/** Pins the story's trigger `top` px down the screen. */
const pin = (trigger: Locator, top: number): Promise<void> =>
  trigger.evaluate((element, y) => {
    Object.assign(element.style, { position: 'fixed', top: `${y}px`, left: '40px' })
  }, top)

test('Combobox: after its list shrinks and grows again it returns to the roomier side', async ({
  page,
}) => {
  await page.setViewportSize(LOW)
  await openStory(page, 'menus-combobox--default')
  const trigger = page.locator('#storybook-root button')
  await pin(trigger, 470)
  await trigger.click()
  const popover = page.getByRole('dialog')
  await expect(popover).toHaveAttribute('data-side', 'top')
  const search = popover.getByRole('combobox')
  await search.fill('zzz')
  await expect(popover).toHaveAttribute('data-side', 'bottom')
  await search.fill('')
  await expect(popover).toHaveAttribute('data-side', 'top')
  await expectReachable(popover.getByRole('option', { name: 'Astro' }))
  expect(await scrollerCount(popover)).toBe(0)
})

/** Taller than the room below the trigger, shorter than the room above it. */
const GROWTH_PX = 200

for (const { name, story, open, content } of [
  {
    name: 'DropdownMenu',
    story: 'menus-dropdownmenu--with-radio-items',
    open: '#storybook-root button',
    content: '[role=menu]',
  },
  {
    name: 'Select',
    story: 'inputs-select--default',
    open: '#storybook-root button',
    content: '[role=listbox]',
  },
] as const) {
  test(`${name}: content that grows while open moves to the roomier side`, async ({ page }) => {
    await page.setViewportSize(LOW)
    await openStory(page, story)
    const trigger = page.locator(open)
    await pin(trigger, 380)
    await trigger.click()
    const box = page.locator(content)
    await expect(box).toHaveAttribute('data-side', 'bottom')
    const before = (await box.boundingBox())!.y
    await box.evaluate((element, height) => {
      const parent = element.querySelector('[data-radix-select-viewport]') ?? element
      parent.insertAdjacentHTML('beforeend', `<div style="height: ${height}px; flex: none"></div>`)
    }, GROWTH_PX)
    await expect.poll(async () => (await box.boundingBox())!.y).toBeLessThan(before)
    await expect
      .poll(async () => {
        const { y, height } = (await box.boundingBox())!
        return y >= 0 && y + height <= LOW.height && height > GROWTH_PX
      })
      .toBe(true)
  })
}

test('ActionConfirmCard: unanswered cards in a scroller do not make the page scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await openStory(page, 'ui-actionconfirmcard--pending')
  const extra = await page.evaluate(() => {
    const card = document.querySelector('[role=status]')!.closest('.rounded-lg')!.outerHTML
    document.body.innerHTML = `<div style="display:flex;flex-direction:column;height:100dvh"><main style="flex:1;min-height:0;overflow-y:auto">${card.repeat(20)}</main></div>`
    document.body.style.padding = '0'
    document.body.style.margin = '0'
    document.body.style.display = 'block'
    const { scrollHeight, clientHeight } = document.documentElement
    return scrollHeight - clientHeight
  })
  expect(extra).toBe(0)
})

/** Phone at 400% zoom, phone, desktop. */
const WIDTHS = [320, 390, 1280]
const HEIGHT = 720

for (const width of WIDTHS) {
  for (const state of ['pending', 'answered']) {
    test(`ActionConfirmCard ${state} at ${width}px: stays under a sticky header, adds no page height`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: HEIGHT })
      await openStory(page, 'ui-actionconfirmcard--pending')
      const card = page.locator('.bg-card').filter({ has: page.getByRole('status') })
      if (state === 'answered') await page.getByRole('button', { name: 'Confirm' }).click()
      // The card far down an inner list, on a page that scrolls a little under a sticky header
      // that has no z-index.
      const size = await page.evaluate(() => {
        const root = document.createElement('div')
        root.style.width = '100%'
        const header = document.createElement('header')
        header.dataset.testHeader = ''
        header.style.cssText = 'position: sticky; top: 0; height: 200px; background: black'
        const list = document.createElement('div')
        list.dataset.testList = ''
        list.style.cssText = 'height: 300px; overflow-y: auto'
        const above = document.createElement('div')
        above.style.height = '3000px'
        const rest = document.createElement('div')
        rest.style.height = '900px'
        const story = document.getElementById('storybook-root')!
        document.body.style.display = 'block'
        root.append(header, list, rest)
        story.before(root)
        list.append(above, story)
        const { scrollHeight } = document.documentElement
        list.scrollTop = list.scrollHeight
        return { scrollHeight, own: root.offsetHeight }
      })
      expect(size.scrollHeight - size.own).toBeLessThan(HEIGHT / 4)

      // Slide the card under the header; the header must be what is painted, and hit, on top.
      const covered = await card.evaluate((el) => {
        const header = document.querySelector('[data-test-header]')!
        window.scrollBy(0, el.getBoundingClientRect().top - 20)
        const box = el.getBoundingClientRect()
        const under = box.bottom < header.getBoundingClientRect().bottom
        const points = [0.1, 0.5, 0.9].map((part) =>
          document.elementFromPoint(box.left + box.width * part, box.top + box.height / 2),
        )
        return { under, points: points.map((hit) => hit === header) }
      })
      expect(covered).toEqual({ under: true, points: [true, true, true] })
    })
  }
}
