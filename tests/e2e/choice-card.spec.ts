import { expect, test, type Page } from '@playwright/test'
import { AA_NON_TEXT, AA_TEXT, contrast } from './contrast'
import { paintOf } from './paint'
import { openStory } from './story'

// #649: a selected ChoiceCard is a border, a tint and a check. Colours, layout and forced colours
// only exist in a browser.
const STORY = 'inputs-choicecard--default'
const THEMES = [
  { theme: 'dark', id: STORY, background: '09090b' },
  { theme: 'light', id: STORY, background: 'ffffff' },
  {
    theme: 'carsickyak light',
    id: 'foundation-carsickyaktheme--tints-light',
    background: 'ffffff',
  },
  { theme: 'carsickyak dark', id: 'foundation-carsickyaktheme--tints-dark', background: '09090b' },
] as const

const boxes = (page: Page): Promise<{ x: number; y: number; w: number; h: number }[]> =>
  page
    .locator('#storybook-root [role="radio"], #storybook-root [role="radio"] *:not(svg, svg *)')
    .evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      }),
    )

for (const { theme, id, background } of THEMES) {
  test(`selected card: text is AA and the check clears 3:1, hovered too (${theme})`, async ({
    page,
  }) => {
    await openStory(page, id, { background })
    const card = page.getByRole('radio', { name: /^Team/ })
    await expect(card).toBeChecked()
    for (const hovered of [false, true]) {
      if (hovered) await card.hover()
      for (const text of [card, card.locator('[data-slot="description"]')]) {
        const paint = await paintOf(text)
        expect(contrast(paint.text, paint.fill)).toBeGreaterThanOrEqual(AA_TEXT)
      }
      const check = await paintOf(card.locator('[data-slot="indicator"]'))
      expect(contrast(check.text, check.fill)).toBeGreaterThanOrEqual(AA_NON_TEXT)
    }
    const other = await paintOf(page.getByRole('radio', { name: /^Solo/ }))
    expect((await paintOf(card)).fill).not.toEqual(other.fill)
  })
}

test('selecting another card moves nothing', async ({ page }) => {
  await openStory(page, STORY)
  const before = await boxes(page)
  await page.getByRole('radio', { name: /^Solo/ }).click()
  await expect(page.getByRole('radio', { name: /^Solo/ })).toBeChecked()
  expect(await boxes(page)).toEqual(before)
})

test.describe('forced colours', () => {
  test.use({ forcedColors: 'active' })

  test('the selected card keeps a visible check and its own border colour', async ({ page }) => {
    await openStory(page, STORY)
    const team = page.getByRole('radio', { name: /^Team/ })
    const solo = page.getByRole('radio', { name: /^Solo/ })
    const check = await paintOf(team.locator('[data-slot="indicator"]'))
    await expect(team.locator('[data-slot="indicator"] svg')).toBeVisible()
    await expect(solo.locator('[data-slot="indicator"] svg')).toHaveCount(0)
    expect(contrast(check.text, check.fill)).toBeGreaterThanOrEqual(AA_NON_TEXT)
    expect((await paintOf(team)).border).not.toEqual((await paintOf(solo)).border)
  })
})
