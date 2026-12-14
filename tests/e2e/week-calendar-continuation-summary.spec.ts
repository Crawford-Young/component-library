import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/*
 * #430: five multi-day events whose middle days meet on Tue 5 May. Past three, the day column draws
 * one "5 events continue" strip in the strip lane instead of a strip each (#423 left each of five
 * strips about 4px at 390px). A press at its centre reaches it, it opens a list of the events, and
 * each listed event opens its usual popover. The rest of the column still takes a create press.
 */

const STORY = 'data-weekcalendarview--multi-day-continuation-many'
const SUMMARY = '5 events continue on Tuesday 5'
const LIST = 'Tuesday 5, continuing all day'
const TITLES = ['Conference', 'Retreat', 'Road trip', 'Festival', 'Hackathon'] as const
const PHONE = { width: 390, height: 844 } as const
const DESKTOP = { width: 1280, height: 900 } as const
/** Layout slack, px: the column's width rounds to device px. */
const SLACK_PX = 1
/** The strip lane's cap and quarter (`CONTINUATION_CAP`, `CONTINUATION_SHARE`). */
const CAP = 1 / 2
const QUARTER = 1 / 4
/** The 1px inset the chip layer keeps on each side of a strip. */
const INSET_PX = 2

const THEMES = [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
] as const

test.use({ timezoneId: 'America/New_York' })

async function openStory(page: Page, hex = '09090b'): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

interface Hit {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly columnWidth: number
  /** A press at the strip's centre reaches its button. */
  readonly centreHit: boolean
  /** A press beside the lane, mid column, reaches an hour cell (create stays free). */
  readonly restIsCell: boolean
}

function hitTest(page: Page, name: string): Promise<Hit> {
  return page.evaluate((label) => {
    const button = [...document.querySelectorAll<HTMLButtonElement>('[data-chip-layer] button')]
      .filter((b) => b.textContent!.startsWith(label.split(' on ')[0]!))
      .at(0)!
    const box = button.getBoundingClientRect()
    const column = button.closest('[data-chip-layer]')!.parentElement!.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const rest = document.elementFromPoint((box.right + column.right) / 2, y)
    return {
      x,
      y,
      width: box.width,
      columnWidth: column.width,
      centreHit: document.elementFromPoint(x, y)?.closest('button') === button,
      restIsCell: rest?.hasAttribute('data-drag-cell') === true,
    }
  }, name)
}

test('at 390px, n=5: one strip a press reaches, list, event popover, focus back', async ({
  page,
}) => {
  await page.setViewportSize(PHONE)
  await openStory(page)
  const tue = page.locator('[data-chip-layer]').nth(2)
  await expect(tue.getByRole('button', { name: /continues all day/ })).toHaveCount(0)
  const summary = page.getByRole('button', { name: SUMMARY })
  const hit = await hitTest(page, SUMMARY)
  expect(hit.centreHit, JSON.stringify(hit)).toBe(true)
  expect(hit.restIsCell, JSON.stringify(hit)).toBe(true)
  // Half the phone column (the lane's cap), less the inset: under 24px, the most the lane allows.
  expect(Math.abs(hit.width - (hit.columnWidth * CAP - INSET_PX))).toBeLessThan(SLACK_PX)

  await page.mouse.click(hit.x, hit.y)
  const list = page.getByRole('dialog', { name: LIST })
  await expect(list).toBeVisible()
  await expect(list.getByRole('listitem')).toHaveCount(TITLES.length)
  for (const title of TITLES) {
    const item = list.getByRole('button', { name: new RegExp(`^${title}.*continues all day`) })
    await expect(item).toBeVisible()
  }
  // Opening moves focus into the list.
  await expect(list.getByRole('button', { name: /^Conference/ })).toBeFocused()

  const festival = list.getByRole('button', { name: /^Festival/ })
  await festival.click()
  const popover = page.getByRole('dialog', { name: 'Festival' })
  await expect(popover).toContainText('continues all day')

  await page.keyboard.press('Escape')
  await expect(popover).toBeHidden()
  await expect(festival).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await expect(summary).toBeFocused()
})

test('at 1280px the summary takes the quarter a lone strip gets', async ({ page }) => {
  await page.setViewportSize(DESKTOP)
  await openStory(page)
  const hit = await hitTest(page, SUMMARY)
  expect(hit.centreHit).toBe(true)
  expect(Math.abs(hit.width - (hit.columnWidth * QUARTER - INSET_PX))).toBeLessThan(SLACK_PX)
})

for (const { theme, hex } of THEMES) {
  test(`at 390px the list and an event popover are axe-clean, target-size on (${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE)
    await openStory(page, hex)
    const axe = (): AxeBuilder =>
      new AxeBuilder({ page }).options({ rules: { 'target-size': { enabled: true } } })
    // The summary only: #423's two-strip lanes on other days are under 24px at this width.
    const strip = await axe().include('[data-continuation-summary]').analyze()
    expect(strip.violations).toEqual([])
    await page.getByRole('button', { name: SUMMARY }).click()
    const list = page.getByRole('dialog', { name: LIST })
    await list.getByRole('button', { name: /^Retreat/ }).click()
    await expect(page.getByRole('dialog', { name: 'Retreat' })).toBeVisible()
    expect((await axe().include('[role="dialog"]').analyze()).violations).toEqual([])
  })
}
