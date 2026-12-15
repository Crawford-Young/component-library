import { expect, test, type Locator, type Page } from '@playwright/test'
import { LINE_SHARE, SIDES, edgeLines, expectRingOnEverySide, tabOnto } from './chip-focus-ring'

/*
 * #381: a multi-day timed event's middle day is a strip down the left quarter of its day column,
 * named "<title>, continues all day". The rest of the column stays free, so a mouse drag-create
 * and a touch hold-create both work beside it. MultiDayContinuation is the day view of Tue 5 May,
 * the middle day of a Mon 20:00 -> Thu 08:00 Conference, with Keynote and Lunch on the day.
 * #424: the middle day never grows the hour window, so the grid keeps the story's 8am-6pm
 * (`hourStart` 8, `hourCount` 10) and the strip is cut square to it.
 */

const STORY = 'data-weekcalendarview--multi-day-continuation'
const WIDTHS = [390, 1280] as const
/** The strip's share of its day column. */
const STRIP_SHARE = 0.25
/** Slack on that share: the chip's own inset gaps. */
const STRIP_SHARE_SLACK = 0.03
/** Where across the column a press lands: right of the strip. */
const FREE_X_SHARE = 0.7
/** A drag-create's travel: inside the Keynote (ends 10:30) to Lunch (12:00) gap. */
const DRAG_PX = 20
/** Longer than the view's 250ms touch hold. */
const TOUCH_HOLD_WAIT_MS = 400
const TOUCH_POINTER_ID = 11
/** Slack between the strip's ends and the column's: sub-pixel rounding. */
const EDGE_SLACK_PX = 1.5

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

test.use({ timezoneId: 'America/New_York' })

async function openStory(page: Page, hex = '09090b', isDark = true): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

function strip(page: Page): { trigger: Locator; chip: Locator } {
  const trigger = page.getByRole('button', { name: /^Conference/ })
  return { trigger, chip: trigger.locator('xpath=..') }
}

interface Box {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** The day column: the parent of its first drag cell. */
async function columnBox(page: Page): Promise<Box> {
  return page.evaluate(() => {
    const r = document.querySelector('[data-drag-cell]')!.parentElement!.getBoundingClientRect()
    return { left: r.left, top: r.top, width: r.width, height: r.height }
  })
}

/**
 * A point in the free part of the column, between Keynote and Lunch, checked to hit a grid cell
 * and not a chip.
 */
async function freePoint(page: Page): Promise<{ x: number; y: number }> {
  const col = await columnBox(page)
  const keynote = (await page.getByRole('button', { name: /^Keynote/ }).boundingBox())!
  const lunch = (await page.getByRole('button', { name: /^Lunch/ }).boundingBox())!
  const x = col.left + col.width * FREE_X_SHARE
  const y = (keynote.y + keynote.height + lunch.y) / 2 - DRAG_PX / 2
  const hitsCell = await page.evaluate(
    ([px, py]) => document.elementFromPoint(px!, py!)?.closest('[data-drag-cell]') != null,
    [x, y],
  )
  expect(hitsCell, 'the free area is a grid cell, not a chip').toBe(true)
  return { x, y }
}

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('the middle day is a quarter-width strip that continues all day', async ({ page }) => {
      await openStory(page)
      const { trigger, chip } = strip(page)
      await expect(trigger).toHaveAccessibleName(/continues all day/)
      const col = await columnBox(page)
      const box = (await chip.boundingBox())!
      expect(box.x - col.left).toBeLessThan(col.width * STRIP_SHARE_SLACK)
      expect(Math.abs(box.width / col.width - STRIP_SHARE)).toBeLessThan(STRIP_SHARE_SLACK)
      // The day's own events lay out beside the strip, never over it.
      for (const name of [/^Keynote/, /^Lunch/]) {
        const other = (await page.getByRole('button', { name }).locator('xpath=..').boundingBox())!
        expect(other.x).toBeGreaterThanOrEqual(box.x + box.width - 1)
      }
      await trigger.click()
      await expect(page.getByRole('dialog', { name: 'Conference' })).toContainText(
        'Continues all day',
      )
    })

    test('the grid keeps the 8am-6pm window and the strip spans it', async ({ page }) => {
      await openStory(page)
      const region = page.getByRole('region', { name: 'Day calendar' })
      await expect(region.getByText('8am', { exact: true })).toBeVisible()
      await expect(region.getByText('5pm', { exact: true })).toBeVisible()
      for (const outside of ['12am', '7am', '6pm', '11pm']) {
        await expect(region.getByText(outside, { exact: true })).toHaveCount(0)
      }
      const col = await columnBox(page)
      const box = (await strip(page).chip.boundingBox())!
      expect(Math.abs(box.y - col.top)).toBeLessThan(EDGE_SLACK_PX)
      expect(Math.abs(box.y + box.height - (col.top + col.height))).toBeLessThan(EDGE_SLACK_PX)
    })

    test('a mouse drag in the free area opens the create popover', async ({ page }) => {
      await openStory(page)
      const { x, y } = await freePoint(page)
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + DRAG_PX, { steps: 4 })
      await page.mouse.up()
      await expect(page.getByRole('dialog', { name: 'New event' })).toBeVisible()
      await expect(page.getByLabel('Event title')).toBeVisible()
    })

    test('a touch hold and drag in the free area opens the create popover', async ({ page }) => {
      await openStory(page)
      const { x, y } = await freePoint(page)
      const init = {
        pointerId: TOUCH_POINTER_ID,
        pointerType: 'touch',
        isPrimary: true,
        bubbles: true,
        button: 0,
      }
      const dispatch = (type: string, clientY: number): Promise<void> =>
        page.evaluate(
          ({ type, x, y, clientY, init }) => {
            document
              .elementFromPoint(x, y)!
              .dispatchEvent(new PointerEvent(type, { ...init, clientX: x, clientY }))
          },
          { type, x, y, clientY, init },
        )
      await dispatch('pointerdown', y)
      await page.waitForTimeout(TOUCH_HOLD_WAIT_MS)
      await dispatch('pointermove', y + DRAG_PX)
      await dispatch('pointerup', y + DRAG_PX)
      await expect(page.getByRole('dialog', { name: 'New event' })).toBeVisible()
      await expect(page.getByLabel('Event title')).toBeVisible()
    })
  })
}

/** Tall enough to show the whole strip, so all four sides are on screen. */
const FULL_DAY_VIEWPORT = { width: 1280, height: 1600 }

test.describe('focus ring', () => {
  test.use({ viewport: FULL_DAY_VIEWPORT, deviceScaleFactor: 2 })

  for (const { theme, hex, isDark } of THEMES) {
    test(`the focused strip shows its ring on all four sides (${theme})`, async ({ page }) => {
      await openStory(page, hex, isDark)
      const { trigger, chip } = strip(page)
      await chip.scrollIntoViewIfNeeded()
      const rest = await edgeLines(page, chip)
      for (const side of SIDES) expect(rest[side].text, `at rest, ${side}`).toBeLessThan(LINE_SHARE)
      await tabOnto(page, trigger)
      expectRingOnEverySide(await edgeLines(page, chip), 'continuation strip')
    })
  }
})

test.describe('forced colours', () => {
  test.use({ viewport: FULL_DAY_VIEWPORT, forcedColors: 'active' })

  test('the focused strip keeps an outline inside its edge', async ({ page }) => {
    await openStory(page)
    const { trigger, chip } = strip(page)
    const outline = (): Promise<string> =>
      chip.evaluate((node) => getComputedStyle(node).outlineStyle)
    expect(await outline(), 'at rest').toBe('none')
    await tabOnto(page, trigger)
    expect(await outline()).toBe('solid')
    expect(await chip.evaluate((node) => getComputedStyle(node).outlineOffset)).toBe('-2px')
  })
})
