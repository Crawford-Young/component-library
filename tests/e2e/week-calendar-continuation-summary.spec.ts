import { expect, test, type Page } from '@playwright/test'
import { axeWithTargetSize, expectTargetSizeMeasured, targetSizePasses } from './target-size'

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

async function openStory(page: Page, hex = '09090b', story = STORY): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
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
  // Opening moves focus into the list, on the event that started first.
  await expect(list.getByRole('button', { name: /^Road trip/ })).toBeFocused()

  const festival = list.getByRole('button', { name: /^Festival/ })
  await festival.click()
  const popover = page.getByRole('dialog', { name: 'Festival' })
  await expect(popover).toContainText('Continues all day')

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
    // Tuesday's summary only, found by its button's accessible name and marked for axe. Not
    // Wednesday's two-event one (#441): it sits 2px from Hackathon's end piece, which runs the
    // whole window, and at about 19px wide misses the spacing exception by about 0.25px. Accepted
    // by the owner as a documented deviation (#464, README "Known accessibility deviations").
    await page
      .getByRole('button', { name: SUMMARY })
      .evaluate((button) =>
        button.closest('[data-continuation-summary]')!.setAttribute('data-axe-scope', ''),
      )
    const strip = await axeWithTargetSize(page).include('[data-axe-scope]').analyze()
    expect(strip.violations).toEqual([])
    expectTargetSizeMeasured(strip)
    // The summary's one button was the target measured.
    expect(targetSizePasses(strip)).toBe(1)
    await page.getByRole('button', { name: SUMMARY }).click()
    const list = page.getByRole('dialog', { name: LIST })
    await list.getByRole('button', { name: /^Retreat/ }).click()
    await expect(page.getByRole('dialog', { name: 'Retreat' })).toBeVisible()
    const dialogs = await axeWithTargetSize(page).include('[role="dialog"]').analyze()
    expect(dialogs.violations).toEqual([])
    expectTargetSizeMeasured(dialogs)
  })
}

/*
 * MultiDayContinuationManyDays: a summary strip on every day from Tue 5 to Sat 9. Each list opens
 * beside its strip where either side has room for it, else below it (#206), and stays inside the
 * viewport at 390px and 1280px. Hackathon (Tue, Wed) starts selected.
 */
const MANY_DAYS = 'data-weekcalendarview--multi-day-continuation-many-days'
const SUMMARIZED = [
  { day: 'Tuesday 5', n: 5 },
  { day: 'Wednesday 6', n: 5 },
  { day: 'Thursday 7', n: 4 },
  { day: 'Friday 8', n: 4 },
  { day: 'Saturday 9', n: 4 },
] as const
/** WCAG 1.4.11: a boundary that marks a component out reaches 3:1 against what is beside it. */
const NON_TEXT_CONTRAST = 3

interface ListRect {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  readonly side: string | null
  readonly vw: number
  readonly vh: number
}

async function openListOn(page: Page, day: string, n: number): Promise<ListRect> {
  const summary = page.getByRole('button', { name: new RegExp(`^${n} events continue on ${day}`) })
  await summary.click()
  const list = page.getByRole('dialog', { name: `${day}, continuing all day` })
  await expect(list).toHaveAttribute('data-state', 'open')
  // Let Radix's positioning settle (it measures after mount) before reading the rect.
  await list.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  const rect = await list.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return {
      left: r.left,
      right: r.right,
      top: r.top,
      bottom: r.bottom,
      side: el.getAttribute('data-side'),
      vw: window.innerWidth,
      vh: window.innerHeight,
    }
  })
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await expect(summary).toBeFocused()
  return rect
}

for (const viewport of [PHONE, DESKTOP]) {
  test(`at ${viewport.width}px every summarized day's list stays inside the viewport`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await openStory(page, '09090b', MANY_DAYS)
    for (const { day, n } of SUMMARIZED) {
      const r = await openListOn(page, day, n)
      const at = `${day}: ${JSON.stringify(r)}`
      expect(r.left, at).toBeGreaterThanOrEqual(0)
      expect(r.right, at).toBeLessThanOrEqual(r.vw)
      expect(r.top, at).toBeGreaterThanOrEqual(0)
      expect(r.bottom, at).toBeLessThanOrEqual(r.vh)
      // Beside the strip on a desktop, as before; below (or above) wherever neither side has room.
      if (viewport === DESKTOP) expect(['right', 'left'], at).toContain(r.side)
    }
  })
}

test('a summary shows the selection ring while an event it lists is selected', async ({ page }) => {
  await openStory(page, '09090b', MANY_DAYS)
  const root = (name: RegExp) => page.getByRole('button', { name }).locator('xpath=..')
  const tue = root(/^5 events continue on Tuesday 5, 1 selected$/)
  const thu = root(/^4 events continue on Thursday 7$/)
  const ring = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--ring').trim(),
  )
  const ringRgb = `rgb(${ring.split(/\s+/).join(', ')})`
  expect(await tue.evaluate((el) => getComputedStyle(el).boxShadow)).toContain(ringRgb)
  expect(await thu.evaluate((el) => getComputedStyle(el).boxShadow)).not.toContain(ringRgb)

  // #431: forced colours drop the ring; a 2px Highlight outline stands in.
  await page.emulateMedia({ forcedColors: 'active' })
  const outline = (el: Element): string => {
    const cs = getComputedStyle(el)
    return `${cs.outlineStyle} ${cs.outlineWidth}`
  }
  expect(await tue.evaluate(outline)).toBe('solid 2px')
  expect(await thu.evaluate(outline)).toMatch(/^none /)
})

function luminance(rgb: string): number {
  const [r, g, b] = rgb
    .match(/\d+(\.\d+)?/g)!
    .slice(0, 3)
    .map(Number) as [number, number, number]
  const lin = (c: number): number => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

for (const { theme, hex } of THEMES) {
  test(`the summary's edge stands 3:1 apart from the grid (${theme})`, async ({ page }) => {
    await openStory(page, hex)
    const colours = await page.locator('[data-continuation-summary]').evaluate((el) => {
      // The grid surface: the first painted background behind the strip's chip layer.
      let under: Element | null = el.parentElement
      let grid = 'rgba(0, 0, 0, 0)'
      while (under !== null && grid === 'rgba(0, 0, 0, 0)') {
        grid = getComputedStyle(under).backgroundColor
        under = under.parentElement
      }
      const edge = getComputedStyle(el, '::after')
      return {
        grid,
        fill: getComputedStyle(el).backgroundColor,
        edge: edge.borderTopColor,
        width: edge.borderTopWidth,
      }
    })
    expect(colours.width).toBe('1px')
    expect(contrast(colours.edge, colours.grid), JSON.stringify(colours)).toBeGreaterThanOrEqual(
      NON_TEXT_CONTRAST,
    )
  })
}
