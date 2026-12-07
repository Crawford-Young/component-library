import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/*
 * WeekCalendarView hoverShrinkCreate: hovering a chip's right edge shrinks it to ~70% of its
 * slot so a normal drag-create works in the freed area. Real layout and hit testing, which
 * happy-dom cannot do.
 */
const STORY = 'data-weekcalendarview--hover-shrink-create'
const SHRINK_RATIO = 0.7
const RATIO_TOLERANCE = 0.03
const EDGE_INSET_PX = 3
const FREED_AREA_RATIO = 0.85
const DRAG_PX = 40
const PRESS_BELOW_TOP_PX = 2
const CHIP_START_HOUR = 9

const themes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

async function openStory(page: Page, hex = '09090b', isDark = true): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

const chipRoot = (page: Page) =>
  page.getByRole('button', { name: /Planning block/ }).locator('xpath=..')

async function box(page: Page): Promise<{ x: number; y: number; width: number; height: number }> {
  return (await chipRoot(page).boundingBox())!
}

async function hoverEdge(page: Page): Promise<void> {
  const b = await box(page)
  await page.mouse.move(b.x + b.width - EDGE_INSET_PX, b.y + b.height / 2)
}

test('hovering the right edge shrinks the chip to ~70%; leaving restores it', async ({ page }) => {
  await openStory(page)
  const before = await box(page)
  await hoverEdge(page)
  await expect
    .poll(async () => (await box(page)).width / before.width)
    .toBeGreaterThan(SHRINK_RATIO - RATIO_TOLERANCE)
  const after = await box(page)
  expect(after.width / before.width).toBeLessThan(SHRINK_RATIO + RATIO_TOLERANCE)
  expect(after.x).toBeCloseTo(before.x, 0)
  await page.mouse.move(before.x + before.width + 80, before.y + before.height / 2)
  await expect.poll(async () => Math.abs((await box(page)).width - before.width)).toBeLessThan(1)
})

test('a drag in the freed area creates an event beside the chip', async ({ page }) => {
  await openStory(page)
  const before = await box(page)
  await hoverEdge(page)
  await expect.poll(async () => (await box(page)).width).toBeLessThan(before.width * 0.75)
  const x = before.x + before.width * FREED_AREA_RATIO
  // The chip starts at 9:00, so a press at its top edge lands in the 9:00 slot.
  const y = before.y + PRESS_BELOW_TOP_PX
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + DRAG_PX, { steps: 4 })
  await page.mouse.up()
  await expect(page.getByLabel('Event title')).toBeVisible()
  // Created beside the chip, in its own slot.
  await expect(page.locator('#create-event-start')).toHaveValue(
    new RegExp(`^0?${CHIP_START_HOUR}$`),
  )
  await expect(page.getByRole('spinbutton', { name: /start.*minute/i })).toHaveValue(/^0?0$/)
  // The chip is back to full width once the gesture ends.
  await expect.poll(async () => Math.abs((await box(page)).width - before.width)).toBeLessThan(1)
})

test('reduced motion resizes with no running animation; no-preference animates width', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openStory(page)
  const root = chipRoot(page)
  const reduced = await root.evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(reduced).toBe('0s')
  const before = await box(page)
  await hoverEdge(page)
  // Instant: no animation or transition is running on the chip at any point after the hover.
  const running = await root.evaluate((el) => el.getAnimations().length)
  expect(running).toBe(0)
  await expect.poll(async () => (await box(page)).width).toBeLessThan(before.width * 0.75)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const animated = await root.evaluate((el) => {
    const cs = getComputedStyle(el)
    return { property: cs.transitionProperty, duration: cs.transitionDuration }
  })
  expect(animated.property).toContain('width')
  expect(animated.duration).toBe('0.15s')
})

for (const { theme, hex, isDark } of themes) {
  test(`HoverShrinkCreate (${theme}) has no axe violations, shrunk or not`, async ({ page }) => {
    await openStory(page, hex, isDark)
    const idle = await new AxeBuilder({ page }).include('#storybook-root').analyze()
    expect(idle.violations).toEqual([])
    await hoverEdge(page)
    const shrunk = await new AxeBuilder({ page }).include('#storybook-root').analyze()
    expect(shrunk.violations).toEqual([])
  })
}
