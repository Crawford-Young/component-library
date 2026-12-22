import { expect, test, type Locator, type Page } from '@playwright/test'
import { paintOf, type Paint } from './paint'
import { openStory } from './story'

// #649: a pinned cell is opaque and looks exactly like the rest of its row, whatever surface the
// table sits on: at rest, hovered, selected, and both.
const STORIES = [
  { name: 'in a Card', id: 'data-datatable--pinned-in-card' },
  { name: 'on the page', id: 'data-datatable--pinned-first-column' },
] as const
const THEMES = [
  { theme: 'dark', background: '09090b', className: '' },
  { theme: 'light', background: 'ffffff', className: '' },
  { theme: 'carsickyak light', background: 'ffffff', className: 'theme-carsickyak' },
  { theme: 'carsickyak dark', background: '09090b', className: 'theme-carsickyak' },
] as const
/** Rounding of an 8-bit composite against `color-mix`. */
const CHANNEL_TOLERANCE = 1

async function open(page: Page, id: string, background: string, className: string): Promise<void> {
  await openStory(page, id, { background })
  if (className !== '') {
    // No table story uses this theme, so its stylesheet is not on the page yet.
    await page.addStyleTag({ path: 'src/styles/themes/carsickyak.css' })
    await page.evaluate((name) => document.documentElement.classList.add(name), className)
  }
  // The page background is the theme's, as in an app: inline, to beat Storybook's own `!important`.
  await page.evaluate(() =>
    document.body.style.setProperty('background', 'rgb(var(--background))', 'important'),
  )
}

/** Every colour fade done: rows on hover, select and theme change, Storybook's own on the page. */
async function settle(row: Locator): Promise<void> {
  await row.evaluate(async () => {
    await Promise.all(document.getAnimations().map((animation) => animation.finished))
  })
}

async function expectRowIsOneColour(row: Locator): Promise<Paint> {
  await settle(row)
  const pinned = await paintOf(row.locator('> :first-child'))
  const next = await paintOf(row.locator('> :nth-child(2)'))
  expect(pinned.ownAlpha).toBe(1)
  for (const channel of [0, 1, 2]) {
    expect(Math.abs(pinned.fill[channel]! - next.fill[channel]!)).toBeLessThanOrEqual(
      CHANNEL_TOLERANCE,
    )
  }
  return pinned
}

for (const { name, id } of STORIES) {
  for (const { theme, background, className } of THEMES) {
    test(`pinned cells ${name} match their row (${theme})`, async ({ page }) => {
      await open(page, id, background, className)
      const rows = page.locator('#storybook-root tr')
      await expectRowIsOneColour(rows.first())
      const rest = await expectRowIsOneColour(rows.nth(1))
      await rows.nth(1).locator('> :nth-child(2)').hover()
      const hovered = await expectRowIsOneColour(rows.nth(1))
      expect(hovered.fill).not.toEqual(rest.fill)
    })
  }
}

for (const { theme, background, className } of THEMES) {
  test(`a selected row and its pinned cell match, hovered or not (${theme})`, async ({ page }) => {
    await open(page, STORIES[0].id, background, className)
    const row = page.locator('#storybook-root tbody tr').first()
    const rest = await expectRowIsOneColour(row)
    await row.getByRole('checkbox').click()
    await expect(row).toHaveAttribute('data-state', 'selected')
    const hovered = await expectRowIsOneColour(row)
    await page.mouse.move(0, 0)
    const selected = await expectRowIsOneColour(row)
    expect(selected.fill).not.toEqual(rest.fill)
    // Hover must not weaken a selected row's fill.
    expect(hovered.fill).toEqual(selected.fill)
  })
}

test('align: right lines the header label, sort button and digits up on one edge', async ({
  page,
}) => {
  await openStory(page, 'data-datatable--right-aligned')
  const edges = await page.locator('#storybook-root tr > :last-child').evaluateAll((cells) =>
    cells.map((cell) => {
      const range = document.createRange()
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
      range.selectNodeContents(walker.nextNode()!)
      return {
        right: Math.round(range.getBoundingClientRect().right),
        numeric: getComputedStyle(cell).fontVariantNumeric,
      }
    }),
  )
  expect(edges.length).toBeGreaterThan(2)
  for (const edge of edges)
    expect(edge).toEqual({ right: edges[0]!.right, numeric: 'tabular-nums' })
})
