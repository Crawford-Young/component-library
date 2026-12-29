import { expect, test, type Locator, type Page } from '@playwright/test'
import { AA_TEXT, contrast } from './contrast'
import { paintOf } from './paint'
import { openStory } from './story'

/*
 * A sidebar item and the collapse button change their text and fill at once: a fade between the two
 * states passes through blends where the text is hard to read. Motion is allowed here, since the
 * suite's default of reduced motion would hide a fade.
 */

const THEMES = [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
] as const

/** The colour properties a fade would run on, as `CSSTransition.transitionProperty` names them. */
function runningColourFades(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter((a): a is CSSTransition => a instanceof CSSTransition)
      .map((a) => a.transitionProperty)
      .filter((property) => /color|fill|stroke/.test(property)),
  )
}

async function expectReadable(target: Locator): Promise<void> {
  const { text, fill } = await paintOf(target)
  expect(contrast(text, fill)).toBeGreaterThanOrEqual(AA_TEXT)
}

for (const { theme, hex } of THEMES) {
  test.describe(`Sidebar colour changes (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await openStory(page, 'layout-sidebar--with-active-item', { background: hex })
    })

    test('hovering an item fades no colour', async ({ page }) => {
      const item = page.getByRole('link', { name: 'Calendar' })
      await item.hover()
      expect(await runningColourFades(page)).toEqual([])
      await expectReadable(item.getByText('Calendar'))
    })

    test('an item becoming current fades no colour', async ({ page }) => {
      const current = page.getByRole('link', { name: 'Goals' })
      const next = page.getByRole('link', { name: 'Habits' })
      const currentClass = await current.getAttribute('class')
      await next.evaluate((el, value) => el.setAttribute('class', value), currentClass!)
      expect(await runningColourFades(page)).toEqual([])
      await expectReadable(next.getByText('Habits'))
    })

    test('hovering the collapse button fades no colour', async ({ page }) => {
      const button = page.getByRole('button', { name: 'Collapse sidebar' })
      await button.hover()
      expect(await runningColourFades(page)).toEqual([])
      await expectReadable(button)
    })
  })
}
