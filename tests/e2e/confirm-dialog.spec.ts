import { expect, test } from '@playwright/test'
import { openStory } from './story'

// Focus, layout and the exit animation only exist in a browser.
const PHONE = { width: 390, height: 844 }
const GUTTER_PX = 16

test('pending: focus stays on the confirm button and nothing dismisses it', async ({ page }) => {
  await openStory(page, 'dialogs-confirmdialog--pending')
  await page.getByRole('button', { name: 'Disconnect calendar' }).click()
  await page.getByRole('button', { name: 'Disconnect', exact: true }).click()
  const confirm = page.getByRole('button', { name: 'Disconnecting…' })
  await expect(confirm).toBeFocused()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Cancel' }).click({ force: true })
  await expect(page.getByRole('alertdialog')).toHaveAttribute('data-state', 'open')
})

test('without a trigger, focus goes back to the button that opened it', async ({ page }) => {
  await openStory(page, 'dialogs-confirmdialog--stays-open-on-failure')
  const opener = page.getByRole('button', { name: 'Remove member' })
  await opener.click()
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('on a phone the dialog keeps a gutter on both sides', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await openStory(page, 'dialogs-confirmdialog--destructive')
  await page.getByRole('button', { name: 'Delete goal' }).click()
  const box = (await page.getByRole('alertdialog').boundingBox())!
  expect(box.x).toBeCloseTo(GUTTER_PX, 0)
  expect(box.x + box.width).toBeCloseTo(PHONE.width - GUTTER_PX, 0)
})
