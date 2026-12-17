import { expect, test } from '@playwright/test'
import { openStory } from './story'

const MIN_ROW_HEIGHT = 48

const themes = [
  { theme: 'dark', query: '', dark: true },
  { theme: 'light', query: '&globals=backgrounds.value:!hex(ffffff)', dark: false },
] as const

for (const { theme, query, dark } of themes) {
  test.describe(`ListRow SettingsRows (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await openStory(page, 'display-listrow--settings-rows', { query })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(dark)
    })

    test('every row is at least 48px tall', async ({ page }) => {
      const heights = await page.$$eval('#storybook-root [data-slot="list-row"]', (els) =>
        els.map((el) => el.getBoundingClientRect().height),
      )
      expect(heights.length).toBeGreaterThanOrEqual(4)
      for (const h of heights) expect(h).toBeGreaterThanOrEqual(MIN_ROW_HEIGHT)
    })

    test('a hairline divider is on every row but the last', async ({ page }) => {
      const widths = await page.$$eval('#storybook-root [data-slot="list-row"]', (els) =>
        els.map((el) => getComputedStyle(el).borderBottomWidth),
      )
      expect(widths.slice(0, -1).every((w) => w === '1px')).toBe(true)
      expect(widths[widths.length - 1]).toBe('0px')
    })

    test('the Switch is named by its label and described by the help line', async ({ page }) => {
      const sw = page.getByRole('switch', { name: 'Notifications' })
      await expect(sw).toHaveAccessibleDescription('Remind me before events start')
    })
  })
}
