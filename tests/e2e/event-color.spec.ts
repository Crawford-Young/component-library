import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * #277: `CalendarEvent.colorHex` in a real browser: the chip, the all-day row and the drag ghost
 * paint the custom colour with a readable black or white text colour.
 */
const STORY = 'data-weekcalendarview--custom-colors'
const MONTH_STORY = 'data-monthcalendarview--custom-colors'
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

async function openStory(
  page: Page,
  hex: string,
  isDark: boolean,
  story: string = STORY,
): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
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

/**
 * The colour of the focus ring beside the fill: the last box-shadow layer with a non-zero spread
 * (Tailwind's empty layers have none; a chip's 1px `--ring` edge band, #288, comes before it),
 * read off the computed style of the element that draws it: the focused element, or for a chip
 * trigger its chip root (#288).
 */
async function focusRing(
  locator: Locator,
  drawnBy: Locator = locator,
): Promise<{ ring: string | null; text: string }> {
  await locator.focus()
  return drawnBy.evaluate((el) => {
    const cs = getComputedStyle(el)
    const layers = cs.boxShadow.match(/rgba?\([^)]+\)[^,]*/g) ?? []
    const ring = layers.filter((l) => !/0px 0px 0px 0px/.test(l)).at(-1)
    return { ring: ring?.match(/rgba?\([^)]+\)/)?.[0] ?? null, text: cs.color }
  })
}

for (const { theme, hex, isDark } of themes) {
  test(`custom chip, cluster button and month pill focus rings use the text colour (${theme})`, async ({
    page,
  }) => {
    await openStory(page, hex, isDark)
    // A keypress first, so programmatic focus matches :focus-visible.
    await page.keyboard.press('Shift')
    const trigger = page.getByRole('button', { name: /^Sunrise run/ })
    expect(await focusRing(trigger, trigger.locator('xpath=..'))).toEqual({
      ring: BLACK,
      text: BLACK,
    })
    const quickEdit = trigger.locator('xpath=..').getByRole('button', { name: 'Quick edit' })
    expect(await focusRing(quickEdit)).toEqual({ ring: BLACK, text: BLACK })
    const darkChip = page.getByRole('button', { name: /^Night shift handover/ })
    expect(await focusRing(darkChip, darkChip.locator('xpath=..'))).toEqual({
      ring: WHITE,
      text: WHITE,
    })

    await openStory(page, hex, isDark, MONTH_STORY)
    await page.keyboard.press('Shift')
    expect(await focusRing(page.getByRole('button', { name: /Sunrise run/ }))).toEqual({
      ring: BLACK,
      text: BLACK,
    })
    expect(await focusRing(page.getByRole('button', { name: /Quick check-in/ }))).toEqual({
      ring: WHITE,
      text: WHITE,
    })
  })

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
