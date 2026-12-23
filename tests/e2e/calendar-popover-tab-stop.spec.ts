import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

// A popover taller than its room scrolls, but with no control inside it had no tab stop: axe's
// scrollable-region-focusable, and no keyboard scrolling outside Chromium.
async function openPopover(page: Page, story: string, name: string): Promise<Locator> {
  await openStory(page, `data-calendareventchip--${story}`)
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  const dialog = page.getByRole('dialog', { name })
  await expect(dialog).toBeVisible()
  return dialog
}

test('a popover that overflows is a tab stop and scrolls with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  const dialog = await openPopover(page, 'long-description-read-only', 'Quarterly review')
  expect(await dialog.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
  await expect(dialog).toHaveAttribute('tabindex', '0')
  const results = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withRules('scrollable-region-focusable')
    .analyze()
  expect(results.violations).toEqual([])
  await expect(dialog).toBeFocused()
  await page.keyboard.press('End')
  await expect.poll(() => dialog.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
})

test('a popover that fits is no tab stop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  const dialog = await openPopover(page, 'with-description', 'Design review')
  await expect(dialog).toHaveAttribute('tabindex', '-1')
})

test('the popover box shows a ring when the keyboard focuses it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await openStory(page, 'data-calendareventchip--long-description-read-only')
  await page.getByRole('button', { name: /^Quarterly review/ }).focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Quarterly review' })
  await expect(dialog).toBeFocused()
  await expect(dialog).toHaveCSS('box-shadow', /0px 0px 0px 2px inset/)
})
