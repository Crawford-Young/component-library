import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * #280: on touch, a long press that selects a chip mounts the selection toolbar above the grid,
 * which pushes the grid down under the still-held finger. The click that ends the press then
 * hit-tests onto whatever is under the finger now (in DenseWeek, the Work event that Mon 10:00
 * Water sits on) and opened its popover. The press only selects: no popover may open, and the
 * next tap must not be swallowed: it adds to the selection, or opens a popover once nothing is
 * selected. Touches go through CDP, so the browser itself emits the
 * pointer events and the click (whether a real device emits that click is not tested here).
 */

const DENSE_WEEK = 'data-weekcalendarview--dense-week'
/** Past the chip's 500ms long press. */
const HOLD_MS = 800
/** Time for a click the touch release produced to land and open a popover. */
const SETTLE_MS = 400
/** Past the click guard's 500ms expiry after a release that produced no click. */
const EXPIRY_WAIT_MS = 800

test.use({
  viewport: { width: 1024, height: 1024 },
  hasTouch: true,
  isMobile: true,
  timezoneId: 'America/New_York',
})

async function showStory(page: Page): Promise<void> {
  await openStory(page, DENSE_WEEK, { background: '09090b' })
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
}

async function centreOf(target: Locator): Promise<{ readonly x: number; readonly y: number }> {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function touchStart(cdp: CDPSession, at: { readonly x: number; readonly y: number }) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
}

async function touchEnd(cdp: CDPSession): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

/** Holds a finger at the target's centre past the long press, then lifts it there. */
async function longPress(page: Page, cdp: CDPSession, target: Locator): Promise<void> {
  await touchStart(cdp, await centreOf(target))
  await page.waitForTimeout(HOLD_MS)
  await touchEnd(cdp)
}

async function tap(cdp: CDPSession, target: Locator): Promise<void> {
  await touchStart(cdp, await centreOf(target))
  await touchEnd(cdp)
}

function water(page: Page): Locator {
  // Monday's column comes first in the DOM.
  return page.getByRole('button', { name: /^Water\s*,\s*10:00/ }).first()
}

test.describe('long press select on a 1024px touch screen #280', () => {
  test('selects the chip and opens no popover, even with the grid shifted under it', async ({
    page,
  }) => {
    await showStory(page)
    const cdp = await page.context().newCDPSession(page)
    const target = water(page)
    const before = await target.boundingBox()

    await longPress(page, cdp, target)

    const toolbar = page.getByRole('toolbar', { name: 'Selected events' })
    await expect(toolbar).toContainText('1 selected')
    await expect(target).toHaveAccessibleName(/selected$/)
    // The premise of the bug: the toolbar shifted the chip away from under the finger.
    expect((await target.boundingBox())!.y).toBeGreaterThan(before!.y)
    await page.waitForTimeout(SETTLE_MS)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test('taps after a long press add and remove events, then open them again', async ({ page }) => {
    await showStory(page)
    const cdp = await page.context().newCDPSession(page)
    const target = water(page)

    await longPress(page, cdp, target)
    const toolbar = page.getByRole('toolbar', { name: 'Selected events' })
    await expect(toolbar).toContainText('1 selected')

    // Straight after the release, a tap on another chip adds it, with no long press of its own.
    const stretch = page.getByRole('button', { name: /^Stretch\s*,\s*6:30/ })
    await tap(cdp, stretch)
    await expect(toolbar).toContainText('2 selected')
    await expect(stretch).toHaveAccessibleName(/selected$/)

    // A tap on a selected chip takes it out; the last one out ends the selection.
    await tap(cdp, stretch)
    await expect(toolbar).toContainText('1 selected')
    await tap(cdp, target)
    await expect(toolbar).toHaveCount(0)
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await tap(cdp, stretch)
    await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible()
  })

  test('a tap on the selected event whose popover is open closes it', async ({ page }) => {
    await showStory(page)
    const cdp = await page.context().newCDPSession(page)
    const target = water(page)
    const popover = page.getByRole('dialog', { name: 'Water' })

    await tap(cdp, target)
    await expect(popover).toBeVisible()
    await longPress(page, cdp, target)
    const toolbar = page.getByRole('toolbar', { name: 'Selected events' })
    await expect(toolbar).toContainText('1 selected')
    await expect(popover).toBeVisible()

    await tap(cdp, target)
    await expect(popover).toHaveCount(0)
    await expect(toolbar).toContainText('1 selected')
  })

  test('a cancelled long press stops guarding clicks once its expiry passes', async ({ page }) => {
    await showStory(page)
    const cdp = await page.context().newCDPSession(page)

    await touchStart(cdp, await centreOf(water(page)))
    await page.waitForTimeout(HOLD_MS)
    // A cancelled touch produces no click, so only the expiry can disarm the guard.
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await page.waitForTimeout(EXPIRY_WAIT_MS)
    // A click with no pointerdown before it (as assistive tech sends) would disarm nothing else.
    await page.getByRole('button', { name: /^Stretch\s*,\s*6:30/ }).evaluate((el) => {
      ;(el as HTMLElement).click()
    })
    await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible()
  })
})
