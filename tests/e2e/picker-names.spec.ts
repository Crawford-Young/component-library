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
    })
  }
}

test('a locked all-day event says so in its name; an unlocked one does not', async ({ page }) => {
  await openStory(page, 'data-weekcalendarview--all-day-clickable')
  await expect(page.getByRole('button', { name: /^Holiday ?, locked$/ })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Conference', exact: true })).toHaveCount(1)
})
