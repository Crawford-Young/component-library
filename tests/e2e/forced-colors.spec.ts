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

test('a focused menu item has an outline, and its siblings none', async ({ page }) => {
  await openStory(page, 'menus-dropdownmenu--default')
  await tabOnto(page, page.getByRole('button', { name: 'Open menu' }))
  await page.keyboard.press('Enter')
  const items = page.getByRole('menu').getByRole('menuitem')
  await expect(items.first()).toBeFocused()
  expect(await outlineStyle(items.first())).toBe('solid')
  expect(await outlineStyle(items.nth(1))).toBe('none')
})
