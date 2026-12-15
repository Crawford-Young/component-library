import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * #476: the continuation summary's 26px floor (a 24px target inside a 1px inset each side) is a
 * share of its column, and percentages resolve against the column's fractional width. Taken over
 * the integer `clientWidth`, which rounds up as well as down, the target drew as narrow as 23.78px
 * (a 457px week, a 52.56px column read as 53). Over the ResizeObserver's fractional width it draws
 * 24px, less at most one 1/64px layout unit where the share's float rounds down. The floor sets the
 * summary's width in columns of 52 to 104px of content (53 to 105px with the border): under 52px
 * half the column, the cap, is narrower, and past 104px the quarter is wider. These viewports run
 * from a 52px column of content to a 107px one.
 */

const STORY = 'data-weekcalendarview--multi-day-continuation-many'
const VIEWPORTS = { from: 453, to: 840 } as const
const HEIGHT_PX = 900
/** WCAG 2.5.8's least target, less Blink's layout unit, which a share's float rounding loses. */
const TARGET_PX = 24
const LAYOUT_UNIT_PX = 1 / 64
/** How long a resize gets for the view's ResizeObserver to re-lay the column. */
const SETTLE_MS = 2_000

test.use({ timezoneId: 'America/New_York' })

/** The narrowest summary button on the page, px. */
function narrowestSummary(page: Page): Promise<number> {
  return page.evaluate(() =>
    Math.min(
      ...[...document.querySelectorAll('[data-continuation-summary] button')].map(
        (b) => b.getBoundingClientRect().width,
      ),
    ),
  )
}

test('the summary keeps its 24px target at every sub-pixel column width its floor sets', async ({
  page,
}) => {
  await page.setViewportSize({ width: VIEWPORTS.from, height: HEIGHT_PX })
  await openStory(page, STORY, { background: '09090b' })
  await expect(page.locator('[data-continuation-summary]')).toHaveCount(2)
  for (let width = VIEWPORTS.from; width <= VIEWPORTS.to; width++) {
    await page.setViewportSize({ width, height: HEIGHT_PX })
    await expect
      .poll(() => narrowestSummary(page), { message: `${width}px viewport`, timeout: SETTLE_MS })
      .toBeGreaterThanOrEqual(TARGET_PX - LAYOUT_UNIT_PX)
  }
})
