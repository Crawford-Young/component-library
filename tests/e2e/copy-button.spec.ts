import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

// Visually hidden text is absolutely positioned, so it can escape a scrolling box; and an extra
// sibling takes part in the parent's spacing. Both only show in a real layout.
const STORY = 'inputs-copybutton--in-layouts'

const group = (page: Page, name: string): Locator => page.getByRole('group', { name, exact: true })

const pageOverflow = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const root = document.documentElement
    return root.scrollHeight - root.clientHeight
  })

/** Space (px) between a row's right edge and its last button. */
const rightInset = (row: Locator): Promise<number> =>
  row.evaluate((el) => {
    const last = [...el.querySelectorAll('button')].at(-1)!
    return el.getBoundingClientRect().right - last.getBoundingClientRect().right
  })

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.resolve() },
    })
  })
  // Freeze the reset, so the result still shows when it is measured.
  await page.clock.install()
  await openStory(page, STORY)
})

test('in an unpositioned scrolling box it never makes the page scroll', async ({ page }) => {
  const box = group(page, 'Scrolling box')
  expect(await box.evaluate((el) => getComputedStyle(el).position)).toBe('static')
  expect(await box.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0)
  expect(await pageOverflow(page), 'at rest').toBe(0)

  for (const button of await box.getByRole('button').all()) {
    // Not a mouse click: that would scroll the button into view first.
    await button.dispatchEvent('click')
  }
  await expect(page.getByRole('status').filter({ hasText: 'Copied' })).toHaveCount(2)
  expect(await pageOverflow(page), 'showing results').toBe(0)
})

test('last in a space-x row it sits where a plain Button would', async ({ page }) => {
  const row = group(page, 'Row')
  const plain = await rightInset(group(page, 'Plain row'))
  expect(await rightInset(row)).toBe(plain)
  await row.getByRole('button', { name: 'Copy' }).click()
  await expect(row.getByText('Copied')).toBeVisible()
  expect(await rightInset(row)).toBe(plain)
})
