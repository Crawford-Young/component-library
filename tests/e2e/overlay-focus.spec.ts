import { expect, test } from '@playwright/test'
import { openStory } from './story'

// `inert`, real Tab order and the blur of a disabled button only exist in a browser.

test('ChatPanel: focus moves in, stays in and returns to the opener', async ({ page }) => {
  await openStory(page, 'overlays-chatpanel--with-fab')
  const fab = page.locator('#storybook-root button').first()
  await fab.focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('complementary', { name: 'AI Assistant' })
  await expect(panel).toBeFocused()
  const close = panel.getByRole('button', { name: 'Close panel' })
  for (const key of ['Tab', 'Tab', 'Shift+Tab']) {
    await page.keyboard.press(key)
    await expect(close).toBeFocused()
  }
  await page.keyboard.press('Escape')
  await expect(fab).toBeFocused()
})

test('ChatPanel: Tab skips controls that are not rendered or not visible', async ({ page }) => {
  await openStory(page, 'overlays-chatpanel--with-fab')
  const fab = page.locator('#storybook-root button').first()
  await fab.focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('complementary', { name: 'AI Assistant' })
  await expect(panel).toBeFocused()
  await panel.evaluate((element) => {
    const hidden = [
      '<input type="file" style="display: none">',
      '<div style="display: none"><button>In a hidden parent</button></div>',
      '<button style="visibility: hidden">Invisible</button>',
    ].join('')
    element.insertAdjacentHTML('afterbegin', hidden)
    element.insertAdjacentHTML('beforeend', `<button>Send</button>${hidden}`)
  })
  const close = panel.getByRole('button', { name: 'Close panel' })
  const send = panel.getByRole('button', { name: 'Send' })
  for (const [key, target] of [
    ['Tab', close],
    ['Tab', send],
    ['Tab', close],
    ['Shift+Tab', send],
    ['Shift+Tab', close],
    ['Shift+Tab', send],
  ] as const) {
    await page.keyboard.press(key)
    await expect(target).toBeFocused()
  }
})

test('PaginationControl: focus stays on Next and Prev at the ends', async ({ page }) => {
  await openStory(page, 'data-paginationcontrol--few-pages')
  const next = page.getByRole('button', { name: 'Go to next page' })
  const previous = page.getByRole('button', { name: 'Go to previous page' })
  await next.focus()
  for (let press = 0; press < 5; press++) await page.keyboard.press('Enter')
  await expect(next).toBeFocused()
  await expect(next).toHaveAttribute('aria-disabled', 'true')
  await expect(page.getByRole('button', { name: 'Go to page 5' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await previous.focus()
  await expect(next).toBeDisabled()
  for (let press = 0; press < 5; press++) await page.keyboard.press('Enter')
  await expect(previous).toBeFocused()
  await expect(previous).toHaveAttribute('aria-disabled', 'true')
})
