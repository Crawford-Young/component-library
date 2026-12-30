import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * An app that asks its own question before a delete places focus itself as its dialog closes, as
 * `onEventDelete`'s note says. Keyboard only: focus never ends on the page body.
 */

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 800 } })

/** Radix hands focus back on a timer after the dialog's content unmounts. */
const FOCUS_SETTLE_MS = 100

async function askToDelete(page: Page, story: string, button: string): Promise<void> {
  await openStory(page, `data-weekcalendarview--${story}`)
  await page.getByRole('button', { name: /^Review/ }).focus()
  await page.keyboard.press('Enter')
  await page.getByRole('dialog').getByRole('button', { name: button, exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alertdialog')).toBeVisible()
}

async function answer(page: Page, name: 'Delete' | 'Keep'): Promise<void> {
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name }).focus()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await page.evaluate((ms) => new Promise((resolve) => setTimeout(resolve, ms)), FOCUS_SETTLE_MS)
}

const FLOWS = [
  { story: 'app-delete-button-dialog', button: 'Delete in app' },
  { story: 'app-dialog-on-delete', button: 'Delete' },
  { story: 'async-confirm-locked-dialog', button: 'Delete' },
] as const

for (const { story, button } of FLOWS) {
  for (const reply of ['Delete', 'Keep'] as const) {
    test(`${story}: ${reply} leaves focus in the calendar`, async ({ page }) => {
      await askToDelete(page, story, button)
      await answer(page, reply)
      await expect(page.getByRole('button', { name: /^Review/ })).toHaveCount(
        reply === 'Delete' ? 0 : 1,
      )
      await expect(
        page
          .getByRole('group', { name: 'Calendar' })
          .and(page.locator(':focus'))
          .or(page.getByRole('group', { name: 'Calendar' }).locator(':focus')),
      ).toHaveCount(1)
    })
  }
}

test('a confirmed locked delete still hands focus to the next chip', async ({ page }) => {
  await askToDelete(page, 'async-confirm-locked-dialog', 'Delete')
  await answer(page, 'Delete')
  await expect(page.getByRole('button', { name: /^Planning/ })).toBeFocused()
})
