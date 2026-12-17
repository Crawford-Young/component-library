import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * #245: AppShell's phone tab bar. Fixed positioning, the md breakpoint and the scroll padding are
 * layout that happy-dom never does, so the real boxes are read here.
 */

const STORY = 'layout-appshell--with-bottom-nav'
const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 800 }
const BAR_HEIGHT = 64
const MIN_TARGET = 44

async function scrollMainToEnd(page: Page): Promise<void> {
  await page.getByRole('main').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
}

test.describe('AppShell bottomNav at 390x844', () => {
  test.use({ viewport: PHONE })

  test('shows a 64px bar at the viewport bottom and hides the rail', async ({ page }) => {
    await openStory(page, STORY)
    const bar = page.getByRole('navigation', { name: 'Main navigation' })
    await expect(bar).toBeVisible()
    const box = (await bar.boundingBox())!
    expect(box.height).toBe(BAR_HEIGHT)
    expect(box.y + box.height).toBe(PHONE.height)
    expect(box.x).toBe(0)
    expect(box.width).toBe(PHONE.width)
    await expect(page.locator('aside[aria-label="Main sidebar"]')).toBeHidden()
  })

  test('the last content row scrolls clear of the bar', async ({ page }) => {
    await openStory(page, STORY)
    await scrollMainToEnd(page)
    const bar = (await page.getByRole('navigation', { name: 'Main navigation' }).boundingBox())!
    const last = (await page.getByText('Goal 30', { exact: true }).boundingBox())!
    expect(last.y + last.height).toBeLessThanOrEqual(bar.y)
    // And still on screen: the padding is the bar's height, not more.
    expect(last.y).toBeGreaterThan(0)
  })

  test('items are icon-over-label targets of at least 44px, the current one marked', async ({
    page,
  }) => {
    await openStory(page, STORY)
    const bar = page.getByRole('navigation', { name: 'Main navigation' })
    const links = bar.getByRole('link')
    await expect(links).toHaveCount(5)
    for (const link of await links.all()) {
      const box = (await link.boundingBox())!
      expect(box.width).toBeGreaterThanOrEqual(MIN_TARGET)
      expect(box.height).toBeGreaterThanOrEqual(MIN_TARGET)
      const icon = (await link.locator('span[aria-hidden="true"]').boundingBox())!
      const label = (await link.locator('span:not([aria-hidden])').boundingBox())!
      expect(icon.y + icon.height).toBeLessThanOrEqual(label.y)
    }
    await expect(bar.getByRole('link', { name: 'Goals' })).toHaveAttribute('aria-current', 'page')
    await expect(bar.locator('[aria-current]')).toHaveCount(1)
  })
})

test.describe('AppShell bottomNav at 1280px', () => {
  test.use({ viewport: DESKTOP })

  test('shows the rail and no bar, with the main unpadded', async ({ page }) => {
    await openStory(page, STORY)
    await expect(page.locator('aside[aria-label="Main sidebar"]')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(1)
    await expect(page.locator('aside[aria-label="Main sidebar"] nav')).toBeVisible()
    await expect(page.locator('#storybook-root > div > nav')).toBeHidden()
    const padding = await page
      .getByRole('main')
      .evaluate((el) => getComputedStyle(el).paddingBottom)
    expect(padding).toBe('0px')
  })
})
