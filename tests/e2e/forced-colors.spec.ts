import { expect, test, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'

/*
 * #293: forced colours (Windows High Contrast) drop box-shadows, so a focus ring drawn as one
 * vanishes there; they repaint an outline, a transparent one included. Components keep a
 * transparent outline on focus, which Tailwind 4's `outline-none` (`outline-style: none`) lost.
 * #294: on a chip the root draws that outline, inside its edge, clear of the title.
 */

test.use({ forcedColors: 'active', timezoneId: 'America/New_York' })

async function openStory(page: Page, story: string): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(09090b)`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

function outlineStyle(el: Locator): Promise<string> {
  return el.evaluate((node) => getComputedStyle(node).outlineStyle)
}

test('a focused Button keeps an outline', async ({ page }) => {
  await openStory(page, 'inputs-button--default')
  const button = page.getByRole('button', { name: 'Button' })
  expect(await outlineStyle(button), 'at rest').toBe('none')
  await tabOnto(page, button)
  expect(await outlineStyle(button)).toBe('solid')
})

test('a focused chip outlines its root, inside its edge and clear of the title', async ({
  page,
}) => {
  await openStory(page, 'data-calendareventchip--focus-ring')
  const trigger = page.getByRole('button', { name: /^Default colour/ })
  const root = trigger.locator('xpath=..')
  expect(await outlineStyle(root), 'at rest').toBe('none')
  await tabOnto(page, trigger)
  expect(await outlineStyle(root)).toBe('solid')
  // One outline: the root's, drawn where `:has()` works, so the trigger drops its own.
  expect(await outlineStyle(trigger)).toBe('none')

  const { width, offset, bandInnerLeft, textLeft } = await root.evaluate((node) => {
    const cs = getComputedStyle(node)
    // The band's inner edge sits -offset inside the left edge; it runs `width` outward from there.
    const inner = node.getBoundingClientRect().left - parseFloat(cs.outlineOffset)
    const walker = document.createTreeWalker(node.querySelector('button')!, NodeFilter.SHOW_TEXT)
    let text: Node | null = walker.nextNode()
    while (text !== null && text.textContent!.trim() === '') text = walker.nextNode()
    const range = document.createRange()
    range.selectNodeContents(text!)
    return {
      width: cs.outlineWidth,
      offset: cs.outlineOffset,
      bandInnerLeft: inner,
      textLeft: range.getBoundingClientRect().left,
    }
  })
  // Width 2px at offset -2px: the band fills the 2px inside the edge and never leaves the chip.
  expect(width).toBe('2px')
  expect(offset).toBe('-2px')
  expect(textLeft).toBeGreaterThanOrEqual(bandInnerLeft)
})

/** NarrowTitles widths swept, px: from a chip that still shows a glyph down to a colour block (#311). */
const NARROW_WIDTHS_PX = [10, 12, 14, 16, 18, 20, 22, 24, 26] as const

test('a focused narrow chip keeps its title inside the outline (#311)', async ({ page }) => {
  await openStory(page, 'data-calendareventchip--narrow-titles')
  const triggers = page.locator('[class*="[container-type:inline-size]"] > button')
  const count = await triggers.count()
  expect(count).toBeGreaterThan(0)
  let measured = 0
  for (let i = 0; i < count; i++) {
    const trigger = triggers.nth(i)
    for (const width of NARROW_WIDTHS_PX) {
      const gap = await trigger.evaluate((button, w) => {
        const root = button.parentElement!
        root.parentElement!.style.width = `${w}px`
        ;(button as HTMLElement).focus({ focusVisible: true })
        const cs = getComputedStyle(root)
        // The band's inner edge sits -offset inside the left edge; it runs `width` outward from there.
        const inner = root.getBoundingClientRect().left - parseFloat(cs.outlineOffset)
        const walker = document.createTreeWalker(button, NodeFilter.SHOW_TEXT)
        let text: Node | null = walker.nextNode()
        while (text !== null && text.textContent!.trim() === '') text = walker.nextNode()
        if (text === null) return null
        const range = document.createRange()
        range.selectNodeContents(text)
        const box = range.getClientRects()[0]
        // A text run an sr-only rule hides (a colour block) has no visible box to clear.
        if (box === undefined || box.width <= 1) return null
        return box.left - inner
      }, width)
      if (gap === null) continue
      measured++
      expect(gap, `chip ${i} at ${width}px`).toBeGreaterThanOrEqual(0)
    }
  }
  expect(measured, 'some narrow widths show text').toBeGreaterThan(0)
})

test('a focused menu item has an outline, and its siblings none', async ({ page }) => {
  await openStory(page, 'menus-dropdownmenu--default')
  await tabOnto(page, page.getByRole('button', { name: 'Open menu' }))
  await page.keyboard.press('Enter')
  const items = page.getByRole('menu').getByRole('menuitem')
  await expect(items.first()).toBeFocused()
  expect(await outlineStyle(items.first())).toBe('solid')
  expect(await outlineStyle(items.nth(1))).toBe('none')
})

/*
 * #308: the same for the parts that hid the outline with `focus:outline-none` or a bare
 * `outline-none` (Tailwind 3 outlined every instance of the latter, focused or not).
 */
test('a focused select item has an outline, and its siblings none', async ({ page }) => {
  await openStory(page, 'inputs-select--default')
  await tabOnto(page, page.getByRole('combobox', { name: 'Select a fruit' }))
  await page.keyboard.press('Enter')
  const options = page.getByRole('option')
  await expect(options.first()).toBeFocused()
  expect(await outlineStyle(options.first())).toBe('solid')
  expect(await outlineStyle(options.nth(1))).toBe('none')
})

test('the selected command item has an outline, and its siblings none', async ({ page }) => {
  await openStory(page, 'menus-command--default')
  const input = page.getByRole('combobox')
  await input.focus()
  const options = page.getByRole('option')
  await page.keyboard.press('ArrowDown')
  // cmdk never moves focus off the input: the outline follows `aria-selected`.
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  expect(await outlineStyle(options.nth(1))).toBe('solid')
  expect(await outlineStyle(options.first())).toBe('none')
})

test('a focused command input outlines its row, inside the clipping root', async ({ page }) => {
  await openStory(page, 'menus-command--default')
  const input = page.getByRole('combobox')
  const row = input.locator('xpath=..')
  expect(await outlineStyle(row), 'at rest').toBe('none')
  await input.focus()
  expect(await outlineStyle(row)).toBe('solid')
  expect(await row.evaluate((node) => getComputedStyle(node).outlineOffset)).toBe('-2px')
  // One outline: the row's, since the input meets the root's clipped top edge.
  expect(await outlineStyle(input)).toBe('none')
})

test('a focused data-table sort button keeps an outline', async ({ page }) => {
  await openStory(page, 'data-datatable--default')
  const sort = page.getByRole('columnheader').getByRole('button').first()
  expect(await outlineStyle(sort), 'at rest').toBe('none')
  await tabOnto(page, sort)
  expect(await outlineStyle(sort)).toBe('solid')
})

test('a focused badge keeps an outline', async ({ page }) => {
  await openStory(page, 'display-badge--default')
  const badge = page.getByText('New', { exact: true })
  expect(await outlineStyle(badge), 'at rest').toBe('none')
  // A badge takes focus only where a consumer makes it focusable; its `focus:` styles then apply.
  await badge.evaluate((node) => {
    ;(node as HTMLElement).tabIndex = 0
    ;(node as HTMLElement).focus()
  })
  expect(await outlineStyle(badge)).toBe('solid')
})
