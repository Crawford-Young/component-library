import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Touch move, resize, create, swipe and selection in the week grid. Touches go through CDP so the
 * browser itself decides between panning (pointercancel) and handing the gesture to the page.
 */

const INTERACTIVE = 'data-weekcalendarview--interactive'
const TOUCH_SWIPE = 'data-weekcalendarview--touch-swipe'
const SELECTION = 'data-weekcalendarview--selection'
const DENSE_DAY = 'data-weekcalendarview--dense-day'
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

function touch(
  cdp: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  ...touchPoints: (Point & { readonly id?: number })[]
): Promise<unknown> {
  return cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
}

interface ArgsWindow {
  log: string[]
  readonly __STORYBOOK_ADDONS_CHANNEL__: { emit: (event: string, data: unknown) => void }
}

/** Wires handlers a story lacks (functions can't go through the URL); each call is logged. */
async function wire(page: Page, storyId: string, names: readonly string[]): Promise<void> {
  await page.evaluate(
    ({ storyId, names }) => {
      const w = window as unknown as ArgsWindow
      w.log = []
      const updatedArgs = Object.fromEntries(names.map((n) => [n, () => w.log.push(n)]))
      w.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs', { storyId, updatedArgs })
    },
    { storyId, names },
  )
  await page.waitForTimeout(SETTLE_MS)
}

const log = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as ArgsWindow).log)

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

  test('hold then drag on the end strip resizes', async ({ page }) => {
    const cdp = await open(page, INTERACTIVE)
    const chip = movable(page)
    await midViewport(chip)
    const hour = (await cell(page, 1, 0).boundingBox())!.height
    const strip = chip.locator('xpath=..').locator('[data-resize="end"]')

    await gesture(page, cdp, await centreOf(strip), { x: 0, y: hour }, DRAG_HOLD_MS)

    await expect(chip).toHaveAccessibleName(/9:00.11:00/)
  })

  for (const edge of ['start', 'end']) {
    test(`a swipe that starts on the ${edge} strip scrolls and resizes nothing`, async ({
      page,
    }) => {
      const cdp = await open(page, INTERACTIVE)
      const chip = movable(page)
      await midViewport(chip)
      const before = await scrollY(page)
      const strip = chip.locator('xpath=..').locator(`[data-resize="${edge}"]`)

      await gesture(page, cdp, await centreOf(strip), { x: 0, y: -100 })

      expect(await scrollY(page)).toBeGreaterThan(before)
      await expect(chip).toHaveAccessibleName(/9:00.10:00/)
    })
  }

  test('a day swipe may start on a resize strip', async ({ page }) => {
    await openStory(page, INTERACTIVE, { background: '09090b', query: '&args=dayCount:4' })
    const cdp = await page.context().newCDPSession(page)
    await wire(page, INTERACTIVE, ['onDateChange', 'onEventResize'])
    const strip = page.locator('[data-chip-layer] [data-resize="end"]').first()

    await gesture(page, cdp, await centreOf(strip), { x: -160, y: 0 })

    expect(await log(page)).toEqual(['onDateChange'])
  })

  test('the hold shows the drag ghost, and a release without a drag changes nothing', async ({
    page,
  }) => {
    const cdp = await open(page, INTERACTIVE)
    const chip = movable(page)
    await midViewport(chip)

    await touch(cdp, 'touchStart', await centreOf(chip))
    await expect(page.getByTestId('ghost-event')).toHaveCount(1)
    await touch(cdp, 'touchEnd')

    await expect(page.getByTestId('ghost-event')).toHaveCount(0)
    await expect(chip).toHaveAccessibleName(/9:00.10:00/)
  })

  test("a second finger's tap leaves a held drag running", async ({ page }) => {
    const cdp = await open(page, INTERACTIVE)
    const chip = movable(page)
    await midViewport(chip)
    const hour = (await cell(page, 1, 0).boundingBox())!.height
    const from = await centreOf(chip)
    const other = await centreOf(cell(page, 5, 9))
    await midViewport(chip)
    const first = { ...from, id: 1 }
    const moved = { x: from.x, y: from.y + hour, id: 1 }

    await touch(cdp, 'touchStart', first)
    await page.waitForTimeout(DRAG_HOLD_MS)
    await touch(cdp, 'touchMove', moved)
    await touch(cdp, 'touchStart', moved, { ...other, id: 2 })
    await touch(cdp, 'touchEnd', { ...other, id: 2 })
    await page.waitForTimeout(SETTLE_MS)

    await expect(chip).toHaveAccessibleName(/9:00.10:00/)
    await expect(page.getByTestId('ghost-event')).toHaveCount(1)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await touch(cdp, 'touchEnd')
    await expect(chip).toHaveAccessibleName(/10:00.11:00/)
  })

  test('a long hold then drag moves an event on a chip that cannot be selected', async ({
    page,
  }) => {
    const cdp = await open(page, INTERACTIVE)
    const chip = movable(page)
    await midViewport(chip)
    const hour = (await cell(page, 1, 0).boundingBox())!.height

    await gesture(page, cdp, await centreOf(chip), { x: 0, y: hour }, 1200)

    await expect(chip).toHaveAccessibleName(/10:00.11:00/)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  for (const holdMs of [600, 900]) {
    test(`an event held ${holdMs}ms then dragged moves, and selects nothing`, async ({ page }) => {
      const cdp = await open(page, SELECTION)
      await wire(page, SELECTION, ['onEventMove', 'onEventResize'])
      const chip = page.getByRole('button', { name: /^Planning/ })
      await midViewport(chip)
      const hour = (await cell(page, 0, 0).boundingBox())!.height
      const top = async (): Promise<number> =>
        (await chip.boundingBox())!.y - (await cell(page, 0, 0).boundingBox())!.y
      const before = await top()

      await gesture(page, cdp, await centreOf(chip), { x: 0, y: hour }, holdMs)

      expect(await top()).toBeCloseTo(before + hour, 0)
      await expect(page.getByRole('toolbar', { name: 'Selected events' })).toHaveCount(0)
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
  }

  test('a long press on a movable event selects on release, and a long drag moves the selection', async ({
    page,
  }) => {
    const cdp = await open(page, SELECTION)
    await wire(page, SELECTION, ['onEventMove', 'onEventResize'])
    const toolbar = page.getByRole('toolbar', { name: 'Selected events' })
    const first = page.getByRole('button', { name: /^Planning/ })
    const second = page.locator('[data-chip-layer] button[aria-haspopup]').nth(1)

    await touch(cdp, 'touchStart', await centreOf(first))
    await page.waitForTimeout(LONG_PRESS_MS)
    await expect(toolbar).toHaveCount(0)
    await touch(cdp, 'touchEnd')
    await expect(toolbar).toContainText('1 selected')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await midViewport(second)
    await gesture(page, cdp, await centreOf(second), { x: 0, y: 0 })
    await expect(toolbar).toContainText('2 selected')

    await midViewport(first)
    const hour = (await cell(page, 0, 0).boundingBox())!.height
    const tops = async (): Promise<number[]> => {
      const grid = (await cell(page, 0, 0).boundingBox())!.y
      return [(await first.boundingBox())!.y - grid, (await second.boundingBox())!.y - grid]
    }
    const before = await tops()

    await gesture(page, cdp, await centreOf(first), { x: 0, y: hour }, LONG_PRESS_MS)

    const after = await tops()
    expect(after[0]).toBeCloseTo(before[0]! + hour, 0)
    expect(after[1]).toBeCloseTo(before[1]! + hour, 0)
    await expect(toolbar).toContainText('2 selected')
  })

  test("a second finger's long press on another event does not select mid-drag", async ({
    page,
  }) => {
    const cdp = await open(page, SELECTION)
    await wire(page, SELECTION, ['onEventMove', 'onEventResize'])
    const first = page.getByRole('button', { name: /^Planning/ })
    await midViewport(first)
    const hour = (await cell(page, 0, 0).boundingBox())!.height
    const from = await centreOf(first)
    const other = await centreOf(
      page.locator('[data-chip-layer] button[aria-haspopup]:not(:has-text("Planning"))').first(),
    )
    const moved = { x: from.x, y: from.y + hour, id: 1 }

    await touch(cdp, 'touchStart', { ...from, id: 1 })
    await page.waitForTimeout(DRAG_HOLD_MS)
    await touch(cdp, 'touchMove', moved)
    await expect(page.getByTestId('ghost-event')).toHaveCount(1)
    await touch(cdp, 'touchStart', moved, { ...other, id: 2 })
    await page.waitForTimeout(LONG_PRESS_MS)
    await touch(cdp, 'touchEnd', { ...other, id: 2 })
    await page.waitForTimeout(SETTLE_MS)

    await expect(page.getByRole('toolbar', { name: 'Selected events' })).toHaveCount(0)
    await expect(page.getByTestId('ghost-event')).toHaveCount(1)
    await touch(cdp, 'touchEnd')
    expect((await first.boundingBox())!.y).toBeGreaterThan(from.y)
  })

  for (const [where, at] of [
    ['middle', 0.5],
    ['bottom strip', 0.85],
  ] as const) {
    test(`a shortest-size event moves by a hold on its ${where}`, async ({ page }) => {
      const cdp = await open(page, DENSE_DAY)
      await wire(page, DENSE_DAY, ['onEventMove', 'onEventResize'])
      const chip = page.getByRole('button', { name: /^Water/ }).first()
      await midViewport(chip)
      const box = (await chip.boundingBox())!
      const hour = (await cell(page, 0, 0).boundingBox())!.height

      await gesture(
        page,
        cdp,
        { x: box.x + box.width / 2, y: box.y + box.height * at },
        { x: 0, y: hour },
        DRAG_HOLD_MS,
      )

      await expect(page.getByRole('button', { name: /^Water.*11:00/ })).toHaveCount(1)
      expect(await log(page)).toEqual(['onEventMove'])
    })
  }

  for (const [name, holdMs] of [
    ['tap', 60],
    ['long press', LONG_PRESS_MS],
  ] as const) {
    test(`a ${name} that wobbles 6px on a short event resizes nothing`, async ({ page }) => {
      const cdp = await open(page, DENSE_DAY)
      await wire(page, DENSE_DAY, ['onEventMove', 'onEventResize'])
      const chip = page.getByRole('button', { name: /^Water/ }).first()
      await midViewport(chip)
      const box = (await chip.boundingBox())!

      await gesture(
        page,
        cdp,
        { x: box.x + box.width / 2, y: box.y + box.height - 3 },
        { x: 0, y: 6 },
        holdMs,
      )

      expect(await log(page)).toEqual([])
    })
  }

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
