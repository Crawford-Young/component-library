import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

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
const SHRUNK_MAX_RATIO = 0.75
const CLUSTER_CLEARANCE_PX = 30
const SHORT_CHIP_STRIP_PX = 10
const RESTORE_MID_MS = 60
const SLOW_TRANSITION_MS = 2000
const STRIP_CENTER_PX = 4
const SLOW_POLL_MS = 8000
const RESTORING_PX = 3
const WALK_STEPS = 6
const WIDTH_STABLE_PX = 1
const WIDTH_SETTLED_PX = 0.01
const PRESS_BELOW_TOP_PX = 2
const CHIP_START_HOUR = 9

const themes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

async function showStory(page: Page, hex = '09090b', isDark = true): Promise<void> {
  await openStory(page, STORY, { background: hex })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

const chipRoot = (page: Page) =>
  page.getByRole('button', { name: /Planning block/ }).locator('xpath=..')

async function box(page: Page): Promise<{ x: number; y: number; width: number; height: number }> {
  return (await chipRoot(page).boundingBox())!
}

const shortChip = (page: Page) =>
  page.getByRole('button', { name: /Quick sync/ }).locator('xpath=..')

async function hoverEdge(page: Page): Promise<void> {
  const b = await box(page)
  await page.mouse.move(b.x + b.width - EDGE_INSET_PX, b.y + b.height / 2)
}

test('hovering the right edge shrinks the chip to ~70%; leaving restores it', async ({ page }) => {
  await showStory(page)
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
  await showStory(page)
  const before = await box(page)
  await hoverEdge(page)
  await expect
    .poll(async () => (await box(page)).width)
    .toBeLessThan(before.width * SHRUNK_MAX_RATIO)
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
  await showStory(page)
  const root = chipRoot(page)
  const reduced = await root.evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(reduced).toBe('0s')
  const before = await box(page)
  await hoverEdge(page)
  // Instant: no animation or transition is running on the chip at any point after the hover.
  const running = await root.evaluate((el) => el.getAnimations().length)
  expect(running).toBe(0)
  await expect
    .poll(async () => (await box(page)).width)
    .toBeLessThan(before.width * SHRUNK_MAX_RATIO)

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
    await showStory(page, hex, isDark)
    const idle = await new AxeBuilder({ page }).include('#storybook-root').analyze()
    expect(idle.violations).toEqual([])
    await hoverEdge(page)
    const shrunk = await new AxeBuilder({ page }).include('#storybook-root').analyze()
    expect(shrunk.violations).toEqual([])
  })
}

test('a 30-minute chip shrinks only from the lower half of its edge', async ({ page }) => {
  await showStory(page)
  const root = shortChip(page)
  const before = (await root.boundingBox())!
  // Above the strip (it sits between 14px and 22px down the chip): nothing happens.
  await page.mouse.move(before.x + before.width - EDGE_INSET_PX, before.y + before.height / 2 - 8)
  await page.waitForTimeout(RESTORE_MID_MS)
  expect((await root.boundingBox())!.width).toBeCloseTo(before.width, 0)
  // In the strip (above the 6px end handle) it shrinks.
  await page.mouse.move(
    before.x + before.width - EDGE_INSET_PX,
    before.y + before.height - SHORT_CHIP_STRIP_PX,
  )
  await expect
    .poll(async () => (await root.boundingBox())!.width / before.width)
    .toBeLessThan(SHRUNK_MAX_RATIO)
})

// #263: the strip used to cover the bottom-right 8x6px of the end resize handle on a 30-minute chip.
const MIN_STRIP_PX = 8
const SUB_PX = 0.5
test('a 30-minute chip has an 8px+ strip that does not overlap the end resize handle', async ({
  page,
}) => {
  await showStory(page)
  const root = shortChip(page)
  const strip = (await root.locator('[data-hover-edge]').boundingBox())!
  const handle = (await root.locator('[data-resize=end]').boundingBox())!
  expect(strip.height).toBeGreaterThanOrEqual(MIN_STRIP_PX - SUB_PX)
  expect(strip.y + strip.height).toBeLessThanOrEqual(handle.y + SUB_PX)
  // The handle's bottom-right corner hits the handle, not the strip.
  const hit = await page.evaluate(
    ([x, y]) => (document.elementFromPoint(x, y) as HTMLElement | null)?.dataset.resize ?? null,
    [handle.x + handle.width - EDGE_INSET_PX, handle.y + handle.height - EDGE_INSET_PX],
  )
  expect(hit).toBe('end')
})

// #268: a 15-minute chip is 14px tall, shorter than the cluster, so its strip runs the full
// height; with a fixed `top-6` the strip had a negative height and the chip never shrank.
test('a 15-minute chip shrinks from the middle of its right edge', async ({ page }) => {
  await showStory(page)
  const root = page.getByRole('button', { name: /^Stretch/ }).locator('xpath=..')
  const before = (await root.boundingBox())!
  await page.mouse.move(before.x + before.width - EDGE_INSET_PX, before.y + before.height / 2)
  await expect
    .poll(async () => (await root.boundingBox())!.width / before.width)
    .toBeLessThan(SHRUNK_MAX_RATIO)
})

test('a tall chip shrinks from just below the quick-action cluster', async ({ page }) => {
  await showStory(page)
  const before = await box(page)
  await page.mouse.move(before.x + before.width - EDGE_INSET_PX, before.y + CLUSTER_CLEARANCE_PX)
  await expect
    .poll(async () => (await box(page)).width)
    .toBeLessThan(before.width * SHRUNK_MAX_RATIO)
})

// #263: the day column has a 1px right border, so its percentage widths resolve against the box
// without it; the stored unshrunk box must end where the chip really ends, not up to 1px past it.
const GUTTER_PROBE_PX = 0.5
test('the chip restores as soon as the pointer is outside its right edge', async ({ page }) => {
  await showStory(page)
  const before = await box(page)
  await hoverEdge(page)
  await expect
    .poll(async () => (await box(page)).width)
    .toBeLessThan(before.width * SHRUNK_MAX_RATIO)
  await page.mouse.move(before.x + before.width + GUTTER_PROBE_PX, before.y + before.height / 2)
  await expect.poll(async () => Math.abs((await box(page)).width - before.width)).toBeLessThan(1)
})

// #263: releasing a move or a resize with the pointer over the chip's right edge must not shrink
// the chip it just dropped.
const PLACE_DRAG_PX = 28
test('a chip dropped by a move does not shrink under the stationary pointer', async ({ page }) => {
  await showStory(page)
  const before = await box(page)
  const x = before.x + before.width - EDGE_INSET_PX
  const y = before.y + before.height / 2
  await page.mouse.move(x, y)
  await expect
    .poll(async () => (await box(page)).width)
    .toBeLessThan(before.width * SHRUNK_MAX_RATIO)
  await page.mouse.down()
  await page.mouse.move(x, y + PLACE_DRAG_PX, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(RESTORE_MID_MS)
  expect(Math.abs((await box(page)).width - before.width)).toBeLessThan(1)
})

test('a chip resized to end under the pointer does not shrink', async ({ page }) => {
  await showStory(page)
  const before = await box(page)
  const x = before.x + before.width - EDGE_INSET_PX
  const y = before.y + before.height - EDGE_INSET_PX
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + PLACE_DRAG_PX, { steps: 4 })
  await page.mouse.up()
  await page.waitForTimeout(RESTORE_MID_MS)
  const after = await box(page)
  expect(after.height).toBeGreaterThan(before.height)
  expect(Math.abs(after.width - before.width)).toBeLessThan(1)
})

test.describe('with motion allowed', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('shrinks, survives a quick return mid-restore, and holds width across the freed area', async ({
    page,
  }) => {
    await showStory(page)
    // Stretch the width transition so "mid-restore" lasts long enough to act in on a loaded CI box.
    await page.addStyleTag({
      content: `[class*="transition-[width]"] { transition-duration: ${SLOW_TRANSITION_MS}ms !important; }`,
    })
    const before = await box(page)
    const edgeX = before.x + before.width - EDGE_INSET_PX
    const midY = before.y + before.height / 2
    await page.mouse.move(edgeX, midY)
    let shrunk = before.width
    await expect
      .poll(
        async () => {
          const w = (await box(page)).width
          const settled =
            w < before.width * SHRUNK_MAX_RATIO && Math.abs(w - shrunk) < WIDTH_SETTLED_PX
          shrunk = w
          return settled
        },
        { timeout: SLOW_POLL_MS },
      )
      .toBe(true)
    // Leave and wait until the chip is visibly growing back, then come back onto its live edge: the
    // strip is under the pointer again while the box is still between shrunk and full width.
    await page.mouse.move(before.x + before.width + 80, midY)
    await expect.poll(async () => (await box(page)).width).toBeGreaterThan(shrunk + RESTORING_PX)
    await page.mouse.move(before.x + (await box(page)).width - STRIP_CENTER_PX, midY)
    await expect
      .poll(async () => Math.abs((await box(page)).width - shrunk), { timeout: SLOW_POLL_MS })
      .toBeLessThan(WIDTH_STABLE_PX)
    // Walk through the freed area: the width never changes.
    for (let i = 0; i <= WALK_STEPS; i++) {
      const x = before.x + before.width * (FREED_AREA_RATIO + (0.1 * i) / WALK_STEPS)
      await page.mouse.move(x, midY)
      expect(Math.abs((await box(page)).width - shrunk)).toBeLessThan(WIDTH_STABLE_PX)
    }
  })
})
