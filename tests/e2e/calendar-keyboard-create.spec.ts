import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { openStory } from './story'

/* The week grid's one keyboard tab stop for creating an event: shown only under keyboard focus. */

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 800 } })

const STORY = 'data-weekcalendarview--interactive'

for (const { theme, hex } of [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
]) {
  test(`Tab reaches it, it shows, creates and takes focus back (${theme})`, async ({ page }) => {
    await openStory(page, STORY, { background: hex })
    const control = page.getByRole('button', { name: 'New event on Sunday, May 3' })
    const chip = page.locator('[data-chip-layer] button').first()
    const before = await chip.boundingBox()
    await expect(control).toHaveCSS('opacity', '0')
    await page.getByRole('button', { name: /^Sat 9$/ }).focus()
    await page.keyboard.press('Tab')
    await expect(control).toBeFocused()
    await expect(control).toHaveCSS('opacity', '1')
    await expect(control).not.toHaveCSS('outline-style', 'none')
    expect(await chip.boundingBox()).toEqual(before)
    const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()
    expect(results.violations).toEqual([])

    await page.keyboard.press('ArrowRight')
    const monday = page.getByRole('button', { name: 'New event on Monday, May 4' })
    await expect(monday).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Event title')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(monday).toBeFocused()
  })
}

test('the hidden control takes no pointer: the grid cell under it does', async ({ page }) => {
  await openStory(page, STORY)
  const control = page.getByRole('button', { name: 'New event on Wednesday, May 6' })
  const box = (await control.boundingBox())!
  const hit = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x!, y!)?.hasAttribute('data-drag-cell'),
    [box.x + box.width / 2, box.y + box.height / 2],
  )
  expect(hit).toBe(true)
})
