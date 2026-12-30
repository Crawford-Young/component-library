import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Touch move, resize, create, swipe and selection in the week grid. Touches go through CDP so the
 * browser itself decides between panning (pointercancel) and handing the gesture to the page.
 */

const INTERACTIVE = 'data-weekcalendarview--interactive'
const TOUCH_SWIPE = 'data-weekcalendarview--touch-swipe'
const SELECTION = 'data-weekcalendarview--selection'
/** Past the 250ms touch hold, short of the 500ms long press. */
const DRAG_HOLD_MS = 350
const LONG_PRESS_MS = 800
const STEPS = 8
/** Time for a scroll or a stray click to show. */
const SETTLE_MS = 400

test.use({
  // Short enough that the story scrolls, wide enough for seven columns.
  viewport: { width: 1024, height: 420 },
  hasTouch: true,
  isMobile: true,
  timezoneId: 'America/New_York',
})

interface Point {
  readonly x: number
  readonly y: number
}

async function open(page: Page, story: string): Promise<CDPSession> {
  await openStory(page, story, { background: '09090b' })
  return page.context().newCDPSession(page)
}

async function centreOf(target: Locator): Promise<Point> {
  await target.scrollIntoViewIfNeeded()
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function gesture(
  page: Page,
  cdp: CDPSession,
  from: Point,
  by: Point,
  holdMs = 0,
): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
  if (holdMs > 0) await page.waitForTimeout(holdMs)
  for (let i = 1; i <= STEPS; i++) {
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: from.x + (by.x * i) / STEPS, y: from.y + (by.y * i) / STEPS }],
    })
    await page.waitForTimeout(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.waitForTimeout(SETTLE_MS)
}

const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

/** Puts the target mid-viewport, so an upward finger has page to scroll. */
async function midViewport(target: Locator): Promise<void> {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }))
}

function movable(page: Page): Locator {
  return page.getByRole('button', { name: /^Drag to move/ })
}

/** The empty hour cell of a day column (0 = Sunday). */
function cell(page: Page, day: number, hour: number): Locator {
  return page
    .locator('[data-chip-layer]')
    .nth(day)
    .locator('xpath=../div[@data-drag-cell]')
    .nth(hour)
}

test.describe('week grid touch gestures', () => {
  test('hold then drag moves an event', async ({ page }) => {
    const cdp = await open(page, INTERACTIVE)
    const chip = movable(page)
    await midViewport(chip)
    const hour = (await cell(page, 1, 0).boundingBox())!.height

    await gesture(page, cdp, await centreOf(chip), { x: 0, y: hour * 2 }, DRAG_HOLD_MS)

    await expect(chip).toHaveAccessibleName(/11:00/)
  })

  test('a drag without a hold scrolls the page and leaves the event', async ({ page }) => {
    const cdp = await open(page, INTERACTIVE)
    const chip = movable(page)
    await midViewport(chip)
    const before = await scrollY(page)

    await gesture(page, cdp, await centreOf(chip), { x: 0, y: -100 })

    expect(await scrollY(page)).toBeGreaterThan(before)
    await expect(chip).toHaveAccessibleName(/9:00/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('dragging the end strip resizes without a hold', async ({ page }) => {
    const cdp = await open(page, INTERACTIVE)
    const chip = movable(page)
    await midViewport(chip)
    const hour = (await cell(page, 1, 0).boundingBox())!.height
    const strip = chip.locator('xpath=..').locator('[data-resize="end"]')

    await gesture(page, cdp, await centreOf(strip), { x: 0, y: hour })

    await expect(chip).toHaveAccessibleName(/11:00/)
  })

  test('the 7-day week creates by hold then drag, and scrolls without the hold', async ({
    page,
  }) => {
    const cdp = await open(page, INTERACTIVE)
    const start = cell(page, 3, 3)
    await midViewport(start)
    const hour = (await start.boundingBox())!.height
    const before = await scrollY(page)

    await gesture(page, cdp, await centreOf(start), { x: 0, y: -100 })
    expect(await scrollY(page)).toBeGreaterThan(before)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await midViewport(start)
    await gesture(page, cdp, await centreOf(start), { x: 0, y: hour * 2 }, DRAG_HOLD_MS)
    const form = page.getByRole('dialog', { name: 'New event' })
    // Pressed mid-cell and dragged two hours: the range covers the slot under the lifted finger.
    await expect(form.getByRole('spinbutton', { name: 'Start minute' })).toHaveValue('30')
    await expect(form.getByRole('spinbutton', { name: 'End minute' })).toHaveValue('45')
  })

  test('a swipe that starts on an event changes the range', async ({ page }) => {
    const cdp = await open(page, TOUCH_SWIPE)
    const range = page.getByTestId('visible-range')
    await expect(range).toHaveText('May 4 – May 7')
    const chip = page.getByRole('button', { name: /^Standup/ }).first()

    await gesture(page, cdp, await centreOf(chip), { x: -160, y: 0 })

    await expect(range).toHaveText('May 8 – May 11')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('a wobbling long press selects; scrolls and swipes keep it, a tap clears it', async ({
    page,
  }) => {
    const cdp = await open(page, SELECTION)
    const chip = page.getByRole('button', { name: /^Supplier call|^Standup/ }).first()
    await midViewport(chip)
    const toolbar = page.getByRole('toolbar', { name: 'Selected events' })

    const at = await centreOf(chip)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: at.x, y: at.y + 4 }],
    })
    await page.waitForTimeout(LONG_PRESS_MS)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(toolbar).toContainText('1 selected')

    const empty = cell(page, 3, 3)
    await midViewport(empty)
    const before = await scrollY(page)
    await gesture(page, cdp, await centreOf(empty), { x: 0, y: -80 })
    expect(await scrollY(page)).toBeGreaterThan(before)
    await expect(toolbar).toContainText('1 selected')

    await midViewport(empty)
    await gesture(page, cdp, await centreOf(empty), { x: -160, y: 0 })
    await expect(toolbar).toContainText('1 selected')

    await midViewport(empty)
    await gesture(page, cdp, await centreOf(empty), { x: 0, y: 0 })
    await expect(toolbar).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})
