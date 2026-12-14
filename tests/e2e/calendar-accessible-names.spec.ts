import { expect, test, type Page } from '@playwright/test'

/*
 * #419 (follows #167): axe 4.14's `label-content-name-mismatch` is inapplicable on an element with
 * no `aria-label` / `aria-labelledby`, so running it on the day-header button and the chip trigger
 * (both named from content since #167) checks nothing. These assert the accessible names directly:
 * the name Playwright resolves from the DOM must start with, and so contain, the visible text.
 */

const STORY = '/iframe.html?id=data-weekcalendarview--default&viewMode=story'

async function open(page: Page): Promise<void> {
  await page.goto(STORY)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

test.describe('calendar accessible names come from visible content', () => {
  test('day-header button is named by its visible day label', async ({ page }) => {
    await open(page)
    const header = page.getByRole('button', { name: 'Mon 4', exact: true })
    await expect(header).toHaveCount(1)
    await expect(header).toHaveAttribute('aria-pressed', /.*/)
    expect(await header.getAttribute('aria-label')).toBeNull()
    expect(await header.getAttribute('aria-labelledby')).toBeNull()
    // The visible text is the label, so the name is not an override of it.
    await expect(header).toContainText('Mon')
    await expect(header).toContainText('4')
  })

  test('chip trigger is named by its visible title, then time and location', async ({ page }) => {
    await open(page)
    const chip = page.getByRole('button', { name: /^Team standup/ })
    await expect(chip).toHaveCount(1)
    expect(await chip.getAttribute('aria-label')).toBeNull()
    expect(await chip.getAttribute('aria-labelledby')).toBeNull()
    await expect(chip).toContainText('Team standup')
    // The sr-only range is appended after the visible content, never replacing it.
    await expect(page.getByRole('button', { name: /^Team standup.*9:00.*9:30/ })).toHaveCount(1)
  })
})
