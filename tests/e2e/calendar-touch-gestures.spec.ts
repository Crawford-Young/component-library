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
  for (const where of ['an event', 'an empty hour']) {
    test(`a right-click on ${where} leaves touch moves and creates working`, async ({ page }) => {
      const cdp = await open(page, INTERACTIVE)
      const chip = movable(page)
      await midViewport(chip)
      const hour = (await cell(page, 1, 0).boundingBox())!.height
      // Pressed and never released: the context menu keeps the release from the page.
      const at = await centreOf(where === 'an event' ? chip : cell(page, 3, 9))
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        ...at,
        button: 'right',
        buttons: 2,
        clickCount: 1,
      })
      await expect(page.getByTestId('ghost-event')).toHaveCount(0)

      await gesture(page, cdp, await centreOf(chip), { x: 0, y: hour * 2 }, DRAG_HOLD_MS)
      await expect(chip).toHaveAccessibleName(/11:00/)

      await gesture(page, cdp, await centreOf(cell(page, 4, 9)), { x: 0, y: hour }, DRAG_HOLD_MS)
      await expect(page.getByRole('dialog', { name: 'New event' })).toBeVisible()
    })
  }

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

test.describe('a second finger cancels a touch gesture', () => {
  // Tall enough that both fingers land without a scroll in between.
  test.use({ viewport: { width: 1024, height: 1500 } })

  const planning = (page: Page): Locator => page.getByRole('button', { name: /^Planning/ }).first()
  const endStrip = (page: Page): Locator =>
    planning(page).locator('xpath=..').locator('[data-resize=end]')
  const emptyCell = (page: Page): Locator => cell(page, 0, 7)
  const otherEvent = (page: Page): Locator =>
    page.locator('[data-chip-layer] button[aria-haspopup]:not(:has-text("Planning"))').first()
  const header = (page: Page): Locator =>
    page.getByRole('button', { name: /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)/ }).first()

  const HANDLERS = ['onEventMove', 'onEventResize', 'onEventCreate', 'onDateChange']

  /** Holds and drags finger 1 down by 60px, then lands finger 2 on `second`. */
  async function twoFingers(
    page: Page,
    first: Locator,
    second: Locator,
  ): Promise<{ readonly cdp: CDPSession; readonly one: Point; readonly two: Point }> {
    const cdp = await open(page, SELECTION)
    await wire(page, SELECTION, HANDLERS)
    const from = { ...(await centreOf(first)), id: 1 }
    const two = { ...(await centreOf(second)), id: 2 }
    const one = { ...from, y: from.y + 60 }
    await touch(cdp, 'touchStart', from)
    await page.waitForTimeout(DRAG_HOLD_MS)
    await touch(cdp, 'touchMove', one)
    await expect(page.getByTestId('ghost-event')).toHaveCount(1)
    await touch(cdp, 'touchStart', one, two)
    return { cdp, one, two }
  }

  /** Moves both fingers 160px sideways, far enough for either to swipe the days. */
  async function swipeBoth(page: Page, cdp: CDPSession, one: Point, two: Point): Promise<void> {
    for (let i = 1; i <= STEPS; i++) {
      const dx = (160 * i) / STEPS
      await touch(cdp, 'touchMove', { ...one, x: one.x + dx }, { ...two, x: two.x + dx })
      await page.waitForTimeout(16)
    }
  }

  async function expectNothingHappened(page: Page): Promise<void> {
    await page.waitForTimeout(SETTLE_MS)
    await expect(page.getByTestId('ghost-event')).toHaveCount(0)
    expect(await log(page)).toEqual([])
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('toolbar', { name: 'Selected events' })).toHaveCount(0)
  }

  for (const [mode, first] of [
    ['move', planning],
    ['resize', endStrip],
    ['create', emptyCell],
  ] as const) {
    for (const [where, second] of [
      ['another event', otherEvent],
      ['the empty grid', (page: Page) => cell(page, 3, 2)],
      ['the header', header],
    ] as const) {
      for (const lifted of ['first', 'second'] as const) {
        test(`${mode}, on ${where}, ${lifted} finger lifted first`, async ({ page }) => {
          const { cdp, one, two } = await twoFingers(page, first(page), second(page))
          await expect(page.getByTestId('ghost-event')).toHaveCount(0)

          await swipeBoth(page, cdp, one, two)
          await touch(cdp, 'touchEnd', {
            ...(lifted === 'first' ? one : two),
            x: (lifted === 'first' ? one.x : two.x) + 160,
          })
          await expectNothingHappened(page)
          await touch(cdp, 'touchEnd')
          await expectNothingHappened(page)

          // All fingers are up: the next hold and drag works.
          await gesture(page, cdp, await centreOf(planning(page)), { x: 0, y: 60 }, DRAG_HOLD_MS)
          expect(await log(page)).toEqual(['onEventMove'])
        })
      }
    }

    test(`${mode}, a long press by the second finger selects nothing`, async ({ page }) => {
      const { cdp, two } = await twoFingers(page, first(page), otherEvent(page))
      await page.waitForTimeout(LONG_PRESS_MS)
      await touch(cdp, 'touchEnd', two)
      await expectNothingHappened(page)
      await touch(cdp, 'touchEnd')
      await expectNothingHappened(page)
    })
  }

  test('a finger resting on the header first does not stop a drag', async ({ page }) => {
    const cdp = await open(page, SELECTION)
    await wire(page, SELECTION, HANDLERS)
    const from = { ...(await centreOf(planning(page))), id: 2 }
    const thumb = { ...(await centreOf(header(page))), id: 1 }
    await touch(cdp, 'touchStart', thumb)
    await touch(cdp, 'touchStart', thumb, from)
    await page.waitForTimeout(DRAG_HOLD_MS)
    await touch(cdp, 'touchMove', thumb, { ...from, y: from.y + 60 })
    await expect(page.getByTestId('ghost-event')).toHaveCount(1)
    await touch(cdp, 'touchEnd', thumb)
    await expect(page.getByTestId('ghost-event')).toHaveCount(1)
    await touch(cdp, 'touchEnd')
    await page.waitForTimeout(SETTLE_MS)
    expect(await log(page)).toEqual(['onEventMove'])
  })
})
