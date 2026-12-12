import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'

/*
 * #309: on touch, a long press that selects a MonthCalendarView pill mounts the selection toolbar
 * above the grid, which shifts the grid under the still-held finger. The click that ends the press
 * then lands on a cell (clearing the selection) or another pill (toggling it). The pressed pill
 * must still be selected after release. Touches go through CDP, so the browser itself emits the
 * pointer events and the click (whether a real device emits that click is not tested here).
 */

const WITH_SELECTION = 'data-monthcalendarview--with-selection'
/** Past the pill's 500ms long press. */
const HOLD_MS = 800
/** Time for a click the touch release produced to land. */
const SETTLE_MS = 400

test.use({
  viewport: { width: 1024, height: 1024 },
  hasTouch: true,
  isMobile: true,
  timezoneId: 'America/New_York',
})

async function centreOf(target: Locator): Promise<{ readonly x: number; readonly y: number }> {
  const box = (await target.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

async function longPress(page: Page, cdp: CDPSession, target: Locator): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [await centreOf(target)],
  })
  await page.waitForTimeout(HOLD_MS)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('a long-pressed pill is still selected after the release, grid shifted or not #309', async ({
  page,
}) => {
  await page.goto(
    `/iframe.html?id=${WITH_SELECTION}&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  const cdp = await page.context().newCDPSession(page)

  // The story starts with two events selected; clear them so the long press mounts the toolbar.
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(page.getByRole('toolbar', { name: 'Selected events' })).toHaveCount(0)

  const pill = page.getByRole('button', { name: /Dentist/ }).first()
  const before = await pill.boundingBox()
  await longPress(page, cdp, pill)
  await page.waitForTimeout(SETTLE_MS)

  await expect(page.getByRole('toolbar', { name: 'Selected events' })).toContainText('1 selected')
  await expect(pill).toHaveAccessibleName(/selected$/)
  // The premise of the bug: the toolbar shifted the pill away from under the finger.
  expect((await pill.boundingBox())!.y).toBeGreaterThan(before!.y)
})
