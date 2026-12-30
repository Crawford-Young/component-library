import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * #677: the name of every button in the open calendar contains what the button shows (WCAG 2.5.3,
 * speech input), and a locked all-day event says it is locked. axe's rule is experimental, so it
 * only runs when named.
 */

const THEMES = [
  { theme: 'dark', background: '09090b' },
  { theme: 'light', background: 'ffffff' },
] as const

const RULE = 'label-content-name-mismatch'

for (const { theme, background } of THEMES) {
  for (const story of ['default', 'with-dropdown-navigation', 'range']) {
    test(`the open ${story} date picker passes axe's ${RULE} (${theme})`, async ({ page }) => {
      await openStory(page, `inputs-datepicker--${story}`, { background })
      await page.locator('#storybook-root button').first().click()
      await expect(page.getByRole('dialog')).toBeVisible()
      const results = await new AxeBuilder({ page }).options({ runOnly: [RULE] }).analyze()
      expect(results.passes.map((rule) => rule.id)).toContain(RULE)
      expect(results.violations.flatMap((v) => v.nodes.map((n) => n.html))).toEqual([])
      const defaults = await new AxeBuilder({ page }).include('[role="dialog"]').analyze()
      expect(defaults.violations.map((v) => v.id)).toEqual([])
    })
  }
}

test('a locked all-day event says so in its name; an unlocked one does not', async ({ page }) => {
  await openStory(page, 'data-weekcalendarview--all-day-clickable')
  await expect(
    page.getByRole('button', { name: /^Holiday ?, \w+day, \w+ \d+ ?, locked$/ }),
  ).toHaveCount(1)
  await expect(page.getByRole('button', { name: /^Conference ?, \w+day, \w+ \d+$/ })).toHaveCount(1)
})

for (const story of ['all-day-long-locked', 'all-day-long-locked-clickable']) {
  for (const width of [390, 1280]) {
    test(`a long locked title does not scroll the page (${story}, ${width}px)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 })
      await openStory(page, `data-weekcalendarview--${story}`)
      await expect(page.getByText(/^Quarterly planning/)).toHaveCount(1)
      const spill = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(spill).toBe(0)
    })
  }
}
