import { expect, test } from '@playwright/test'
import { openStory } from './story'

// #251: on a phone the FAB must sit above a sticky bottom bar, not over its actions. Layout only
// exists in a browser.
const PHONE = { width: 390, height: 844 } as const
const STORY = 'overlays-chatfab--clear-of-sticky-bar'
/** The story's sticky bar height (px) and the FAB's default 1.5rem gap. */
const BAR_HEIGHT_PX = 64
const DEFAULT_GAP_PX = 24
const DEFAULT_STORY = 'overlays-chatfab--default'
const THEMES = [
  { theme: 'dark', background: '09090b', dark: true },
  { theme: 'light', background: 'ffffff', dark: false },
] as const

for (const { theme, background, dark } of THEMES) {
  test(`ChatFab clears a sticky bottom bar at 390px (${theme})`, async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openStory(page, STORY, { background })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(dark)

    const rects = await page.evaluate(() => {
      const fab = document.querySelector<HTMLElement>('button[aria-label="Open AI assistant"]')!
      const bar = document.querySelector<HTMLElement>('[data-testid="sticky-bar"]')!
      const f = fab.getBoundingClientRect()
      const b = bar.getBoundingClientRect()
      return {
        fabBottom: f.bottom,
        fabRight: f.right,
        barTop: b.top,
        viewportW: innerWidth,
        viewportH: innerHeight,
      }
    })

    // Exactly the default 1.5rem gap above the bar (bar height + gap from the viewport bottom).
    expect(
      Math.abs(rects.viewportH - rects.fabBottom - (DEFAULT_GAP_PX + BAR_HEIGHT_PX)),
    ).toBeLessThanOrEqual(1)
    expect(rects.fabBottom).toBeLessThanOrEqual(rects.barTop)
    expect(rects.fabRight).toBeLessThanOrEqual(rects.viewportW)
  })
}

test('ChatFab keeps its default corner placement without bottomOffset', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await openStory(page, DEFAULT_STORY)
  const gap = await page.evaluate(() => {
    const f = document
      .querySelector<HTMLElement>('button[aria-label="Open AI assistant"]')!
      .getBoundingClientRect()
    return innerHeight - f.bottom
  })
  expect(gap).toBe(DEFAULT_GAP_PX)
})

// #575: a consumer's `md:bottom-6` undoes the lift from `md` up, which an inline `bottom` could not.
const DESKTOP = { width: 1280, height: 800 } as const
const LIFTED_STORY = 'overlays-chatfab--lifted-below-md'

for (const [name, viewport, expectedGap] of [
  ['390px', PHONE, DEFAULT_GAP_PX + BAR_HEIGHT_PX],
  ['1280px', DESKTOP, DEFAULT_GAP_PX],
] as const) {
  test(`ChatFab md:bottom-6 sets the lift only below md (${name})`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await openStory(page, LIFTED_STORY)
    const gap = await page.evaluate(() => {
      const f = document
        .querySelector<HTMLElement>('button[aria-label="Open AI assistant"]')!
        .getBoundingClientRect()
      return innerHeight - f.bottom
    })
    expect(Math.abs(gap - expectedGap)).toBeLessThanOrEqual(1)
  })
}
