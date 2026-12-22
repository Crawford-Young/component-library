import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * MobileNav's focus, scroll lock, breakpoint and safe areas: real layout and focus, which
 * happy-dom doesn't have. The story's header is not sticky, so a focus return that scrolls would
 * show.
 */

const DEFAULT = 'navigation-mobilenav--default'
const OPEN = 'navigation-mobilenav--open'
const LONG_LIST = 'navigation-mobilenav--long-list'
const PHONE = { width: 390, height: 844 }
/** Exactly Tailwind's `md`: the first width without the menu. */
const DESKTOP = { width: 768, height: 844 }
const MIN_TARGET = 44

const trigger = (page: Page): Locator => page.locator('button[aria-haspopup="dialog"]')
const menu = (page: Page): Locator => page.getByRole('dialog', { name: 'Acme' })
const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

async function expectTarget(target: Locator): Promise<void> {
  const box = (await target.boundingBox())!
  expect(box.width).toBeGreaterThanOrEqual(MIN_TARGET)
  expect(box.height).toBeGreaterThanOrEqual(MIN_TARGET)
}

test.use({ viewport: PHONE })

test('the keyboard opens it, stays inside it, and Escape hands focus back', async ({ page }) => {
  await openStory(page, DEFAULT)
  await expect(trigger(page)).toHaveAccessibleName('Open menu')
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false')
  await expectTarget(trigger(page))

  await page.keyboard.press('Tab')
  await expect(trigger(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(menu(page)).toBeVisible()
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'true')

  const close = menu(page).getByRole('button', { name: 'Close menu' })
  await expect(close).toBeFocused()
  await expectTarget(close)
  const links = menu(page).getByRole('link')
  await expect(links).toHaveCount(5)
  for (const link of await links.all()) {
    await page.keyboard.press('Tab')
    await expect(link).toBeFocused()
    await expectTarget(link)
  }
  await page.keyboard.press('Tab')
  await expect(close, 'Tab wraps').toBeFocused()

  await page.keyboard.press('Escape')
  await expect(menu(page)).toBeHidden()
  await expect(trigger(page)).toBeFocused()
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false')
})

test('marks the current page only', async ({ page }) => {
  await openStory(page, OPEN)
  await expect(menu(page).locator('[aria-current]')).toHaveCount(1)
  await expect(menu(page).getByRole('link', { name: 'Home' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('choosing a link closes the menu, follows it, and keeps the page there', async ({ page }) => {
  await openStory(page, DEFAULT)
  await trigger(page).click()
  await menu(page).getByRole('link', { name: 'Writing' }).click()
  await expect(menu(page)).toBeHidden()
  await expect(page).toHaveURL(/#writing$/)
  await expect(trigger(page)).toBeFocused()
  // The focus return must not scroll back up to the header.
  await expect(page.locator('#writing')).toBeInViewport()
  await expect(trigger(page)).not.toBeInViewport()
})

test('Back closes the menu', async ({ page }) => {
  await openStory(page, DEFAULT)
  await page.evaluate(() => {
    history.pushState(null, '', '#pushed')
  })
  await trigger(page).click()
  await expect(menu(page)).toBeVisible()
  await page.evaluate(() => {
    history.back()
  })
  await expect(menu(page)).toBeHidden()
})

test('a long list scrolls to its last link and the page behind does not move', async ({ page }) => {
  await openStory(page, LONG_LIST)
  const last = menu(page).getByRole('link', { name: 'Section 24' })
  await expect(last).not.toBeInViewport()
  await menu(page).getByRole('navigation').hover()
  await page.mouse.wheel(0, 5000)
  await expect(last).toBeInViewport({ ratio: 1 })
  // Past the end of the list, the scroll must not carry on into the page.
  await page.mouse.wheel(0, 5000)
  await expect(menu(page).getByRole('button', { name: 'Close menu' })).toBeInViewport({ ratio: 1 })
  expect(await scrollY(page)).toBe(0)
})

test('growing past the breakpoint closes it and frees the page', async ({ page }) => {
  await openStory(page, OPEN)
  await expect(menu(page)).toBeVisible()
  await page.setViewportSize(DESKTOP)
  await expect(page.locator('[role="dialog"]')).toHaveCount(0)
  await expect(trigger(page)).toBeHidden()

  // Reachable by assistive tech, the mouse and the wheel again.
  const desktopLink = page.getByRole('navigation', { name: 'Main' }).getByRole('link').last()
  await page.mouse.move(DESKTOP.width / 2, DESKTOP.height / 2)
  await page.mouse.wheel(0, 300)
  await expect.poll(() => scrollY(page)).toBeGreaterThan(0)
  await desktopLink.click()
  await expect(page).toHaveURL(/#about$/)

  await page.setViewportSize(PHONE)
  await expect(trigger(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('[role="dialog"]')).toHaveCount(0)
})

test('keeps its controls clear of the safe areas', async ({ page }) => {
  await openStory(page, LONG_LIST)
  const insets = { top: 47, right: 20, bottom: 34, left: 20 }
  const session = await page.context().newCDPSession(page)
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets })
  const close = menu(page).getByRole('button', { name: 'Close menu' })
  await expect.poll(async () => (await close.boundingBox())!.y).toBeGreaterThanOrEqual(insets.top)
  const closeBox = (await close.boundingBox())!
  expect(closeBox.x + closeBox.width).toBeLessThanOrEqual(PHONE.width - insets.right)

  const last = menu(page).getByRole('link', { name: 'Section 24' })
  await menu(page)
    .getByRole('navigation')
    .evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
  const lastBox = (await last.boundingBox())!
  expect(lastBox.x).toBeGreaterThanOrEqual(insets.left)
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(PHONE.height - insets.bottom)
})
