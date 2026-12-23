import { expect, test } from '@playwright/test'
import { AA_TEXT, contrast } from './contrast'
import { paintOf } from './paint'
import { openStory } from './story'

// #649: an on toggle is a tint (accent-subtle fill, accent-text, accent border), and hovering it
// keeps those colours: the variants' own `hover:` fills must not win over the on state.
const THEMES = [
  { theme: 'dark', id: 'inputs-toggle--on-state', background: '09090b' },
  { theme: 'light', id: 'inputs-toggle--on-state', background: 'ffffff' },
  {
    theme: 'carsickyak light',
    id: 'foundation-carsickyaktheme--tints-light',
    background: 'ffffff',
  },
  { theme: 'carsickyak dark', id: 'foundation-carsickyaktheme--tints-dark', background: '09090b' },
] as const

for (const { theme, id, background } of THEMES) {
  for (const variant of ['default', 'outline'] as const) {
    test(`${variant} toggle: on state is AA at rest and on hover (${theme})`, async ({ page }) => {
      await openStory(page, id, { background })
      const toggle = page.getByRole('button', { name: new RegExp(`^${variant} on$`, 'i') })
      await expect(toggle).toHaveAttribute('aria-pressed', 'true')
      const rest = await paintOf(toggle)
      expect(contrast(rest.text, rest.fill)).toBeGreaterThanOrEqual(AA_TEXT)
      expect(rest.border).not.toEqual(rest.fill)

      await toggle.hover()
      expect(await toggle.evaluate((el) => el.matches(':hover'))).toBe(true)
      expect(await paintOf(toggle)).toEqual(rest)
    })
  }
}

// A tooltip trigger replaces the item's `data-state` with its own, so the look cannot rest on it.
test('a selected item keeps its look inside a tooltip', async ({ page }) => {
  await openStory(page, 'inputs-togglegroup--with-tooltips')
  const on = page.getByRole('radio', { name: 'Align left' })
  await expect(on).toHaveAttribute('data-state', 'closed')
  const look = await paintOf(on)
  expect(look.border).not.toEqual(look.fill)

  await openStory(page, 'inputs-togglegroup--always-one-selected')
  expect(look).toEqual(await paintOf(page.getByRole('radio', { name: 'Week' })))
})

test('turning a toggle on moves nothing', async ({ page }) => {
  await openStory(page, 'inputs-toggle--on-state')
  for (const variant of ['default', 'outline']) {
    const toggle = page.getByRole('button', { name: `${variant} off` })
    const before = await toggle.boundingBox()
    await toggle.click()
    await expect(toggle).toHaveAttribute('data-state', 'on')
    expect(await toggle.boundingBox()).toEqual(before)
  }
})

test.describe('forced colours', () => {
  test.use({ forcedColors: 'active' })

  test('an on toggle has a different border from an off one', async ({ page }) => {
    await openStory(page, 'inputs-toggle--on-state')
    for (const variant of ['default', 'outline']) {
      const border = (state: string): Promise<string> =>
        page
          .getByRole('button', { name: `${variant} ${state}` })
          .evaluate((el) => getComputedStyle(el).borderTopColor)
      expect(await border('on')).not.toBe(await border('off'))
    }
  })
})
