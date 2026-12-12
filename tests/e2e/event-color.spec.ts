import { expect, test, type Page } from '@playwright/test'

/*
 * #277: `CalendarEvent.colorHex` in a real browser: the chip, the all-day row and the drag ghost
 * paint the custom colour with a readable black or white text colour.
 */
const STORY = 'data-weekcalendarview--custom-colors'
/** #F6BF26 and the black text picked for it, as computed style reports them. */
const AMBER = 'rgb(246, 191, 38)'
const BLACK = 'rgb(0, 0, 0)'
/** #616161 and its white text. */
const GREY = 'rgb(97, 97, 97)'
const WHITE = 'rgb(255, 255, 255)'
const DRAG_PX = 60
const DRAG_STEPS = 6

const themes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

async function openStory(page: Page, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

function colours(page: Page, selector: string): Promise<{ bg: string; fg: string }> {
  return page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const cs = getComputedStyle(el)
      return { bg: cs.backgroundColor, fg: cs.color }
    })
}

for (const { theme, hex, isDark } of themes) {
  test(`chip and all-day item take colorHex with readable text (${theme})`, async ({ page }) => {
    await openStory(page, hex, isDark)
    const chip = page.getByRole('button', { name: /^Sunrise run/ }).locator('xpath=..')
    await expect(chip).toHaveCSS('background-color', AMBER)
    await expect(chip).toHaveCSS('color', BLACK)
    const allDay = page.getByLabel('Public holiday', { exact: true })
    await expect(allDay).toHaveCSS('background-color', GREY)
    await expect(allDay).toHaveCSS('color', WHITE)
  })

  test(`dragging a custom-coloured chip shows a ghost in its colour (${theme})`, async ({
    page,
  }) => {
    await openStory(page, hex, isDark)
    const trigger = page.getByRole('button', { name: /^Sunrise run/ })
    const b = (await trigger.boundingBox())!
    const x = b.x + b.width / 2
    const y = b.y + b.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + DRAG_PX, { steps: DRAG_STEPS })
    await expect(page.getByTestId('ghost-event').first()).toBeAttached()
    expect(await colours(page, '[data-testid="ghost-event"]')).toEqual({ bg: AMBER, fg: BLACK })
    await page.mouse.up()
    await expect(page.getByTestId('ghost-event')).toHaveCount(0)
  })
}
