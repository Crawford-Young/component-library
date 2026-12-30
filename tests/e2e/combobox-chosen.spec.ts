import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * A labelled Combobox keeps its value in what is announced, and opens on the chosen option
 * (highlighted, scrolled into view, named as selected), not on the first one.
 */

const STORY = 'menus-combobox--labelled'

for (const [theme, background] of [
  ['dark', '09090b'],
  ['light', 'ffffff'],
] as const) {
  test(`a labelled Combobox announces its value and opens on it (${theme})`, async ({ page }) => {
    await openStory(page, STORY, { background })
    const trigger = page.getByRole('button', { name: 'Home zone' })
    await expect(trigger).toHaveAccessibleDescription('Zone 20')
    await expect(page.getByRole('button', { name: /^Backup zone Select option/ })).toHaveCount(1)

    await trigger.press('Enter')
    const chosen = page.getByRole('option', { name: /^Zone 20 ?, selected$/ })
    await expect(chosen).toHaveAttribute('aria-selected', 'true')
    await expect(chosen).toBeInViewport()
    // cmdk's list has no name of its own; that rule is the Command primitive's, not under test.
    const results = await new AxeBuilder({ page })
      .include('[role="dialog"]')
      .withRules(['aria-allowed-attr', 'aria-valid-attr-value', 'color-contrast'])
      .analyze()
    expect(results.violations).toEqual([])
    // Enter on the highlighted option is the chosen one, so one more arrow moves to its neighbour.
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('option', { name: 'Zone 21' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })
}
