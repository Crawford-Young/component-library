import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/*
 * Week calendar view modes (company-ops#33): touch swipe between ranges, Ctrl+click multi-select
 * with its toolbar, and axe on the new stories in both themes.
 */

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
]

async function openStory(page: Page, id: string, hex = '09090b'): Promise<void> {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

async function touchSwipe(page: Page, selector: string, dx: number): Promise<void> {
  await page.locator(selector).first().scrollIntoViewIfNeeded()
  const box = (await page.locator(selector).first().boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const init = { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, button: 0 }
  await page.evaluate(
    ({ x, y, dx, init, selector }) => {
      const el = document.querySelector(selector)!
      el.dispatchEvent(new PointerEvent('pointerdown', { ...init, clientX: x, clientY: y }))
      el.dispatchEvent(new PointerEvent('pointerup', { ...init, clientX: x + dx, clientY: y }))
    },
    { x, y, dx, init, selector },
  )
}

test('touch swipe on the 4-day view steps the visible range', async ({ page }) => {
  await openStory(page, 'data-weekcalendarview--touch-swipe')
  const range = page.getByTestId('visible-range')
  await expect(range).toHaveText('May 4 – May 7')
  const header = '[aria-label="4-day calendar"] button[aria-pressed]'
  await touchSwipe(page, header, -120)
  await expect(range).toHaveText('May 8 – May 11')
  await touchSwipe(page, header, 120)
  await expect(range).toHaveText('May 4 – May 7')
})

test('a short swipe does not navigate', async ({ page }) => {
  await openStory(page, 'data-weekcalendarview--touch-swipe')
  await touchSwipe(page, '[aria-label="4-day calendar"] button[aria-pressed]', -20)
  await expect(page.getByTestId('visible-range')).toHaveText('May 4 – May 7')
})

test('Ctrl+click two chips shows the selection toolbar; Escape clears it', async ({ page }) => {
  await openStory(page, 'data-weekcalendarview--selection')
  const toolbar = page.getByRole('toolbar', { name: 'Selected events' })
  await expect(toolbar).toHaveCount(0)
  await page
    .getByRole('button', { name: /Standup/ })
    .first()
    .click({ modifiers: ['Control'] })
  await page
    .getByRole('button', { name: /Design review/ })
    .first()
    .click({ modifiers: ['Control'] })
  await expect(toolbar).toBeVisible()
  await expect(toolbar).toContainText('2 selected')
  await page.keyboard.press('Escape')
  await expect(toolbar).toHaveCount(0)
})

const AXE_STORIES = [
  { name: 'DayView', id: 'data-weekcalendarview--day-view' },
  { name: 'FourDayView', id: 'data-weekcalendarview--four-day-view' },
  { name: 'Selection', id: 'data-weekcalendarview--selection' },
  { name: 'TouchSwipe', id: 'data-weekcalendarview--touch-swipe' },
]

for (const { name, id } of AXE_STORIES) {
  for (const { theme, hex, isDark } of THEMES) {
    test(`WeekCalendarView ${name} (${theme}) has no axe violations`, async ({ page }) => {
      await openStory(page, id, hex)
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      if (name === 'Selection') {
        await page
          .getByRole('button', { name: /Standup/ })
          .first()
          .click({ modifiers: ['Control'] })
        await expect(page.getByRole('toolbar', { name: 'Selected events' })).toBeVisible()
      }
      const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()
      expect(results.violations).toEqual([])
    })
  }
}
