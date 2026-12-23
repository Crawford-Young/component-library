import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * A list taller than the window has to stop at the window's edge and scroll with the wheel.
 * Needs real layout: happy-dom has none.
 */
const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 390, height: 500 },
]
const WHEEL_STEP = 20_000

/** Whole box inside the window, last row off it until the wheel scrolls the list to its end. */
async function expectScrolls(page: Page, list: Locator, last: Locator): Promise<void> {
  await expect(list).toBeVisible()
  await expect
    .poll(() =>
      list.evaluate((node) => {
        const box = node.getBoundingClientRect()
        return box.top >= 0 && box.bottom <= window.innerHeight
      }),
    )
    .toBe(true)
  await expect(last).toBeAttached()
  await expect(last).not.toBeInViewport()
  await list.hover()
  await page.mouse.wheel(0, WHEEL_STEP)
  await expect(last).toBeInViewport({ ratio: 1 })
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport })

    test('a long Select scrolls and its last item can be picked', async ({ page }) => {
      await openStory(page, 'inputs-select--long-list')
      await page.getByRole('combobox').click()
      const last = page.getByRole('option', { name: 'Zone 100' })
      await expectScrolls(page, page.getByRole('listbox'), last)
      await last.click()
      await expect(page.getByRole('combobox')).toHaveText('Zone 100')
    })

    for (const menu of ['dropdownmenu', 'contextmenu']) {
      test(`a long ${menu} and its submenu scroll`, async ({ page }) => {
        await openStory(page, `menus-${menu}--long-list`)
        if (menu === 'dropdownmenu') await page.getByRole('button').click()
        else await page.getByText('Right-click').click({ button: 'right' })
        await expectScrolls(
          page,
          page.getByRole('menu'),
          page.getByRole('menuitem', { name: 'Item 100' }),
        )
        // Storybook opens in the dark theme: its scrollbar must not be a white track.
        await expect(page.getByRole('menu')).toHaveCSS('color-scheme', 'dark')
        await page.mouse.wheel(0, -WHEEL_STEP)
        await page.getByRole('menuitem', { name: 'More' }).click()
        await expectScrolls(
          page,
          page.getByRole('menu', { name: 'More' }),
          page.getByRole('menuitem', { name: 'Sub 100' }),
        )
      })
    }
  })
}
