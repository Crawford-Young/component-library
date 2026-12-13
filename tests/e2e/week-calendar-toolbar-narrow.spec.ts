import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/*
 * #356: the toolbar row (CalendarNavBar) overflowed a 390px viewport (the ExpandedDate story by
 * 9px) and clipped the next button. At 390px it must fit its own box, and every nav button must
 * be fully on screen and at least 24px square (axe `target-size`). The Month select gives up
 * width but stays readable.
 *
 * #361: at 360 and 320px the shrinking Month select clipped to "Se" / nothing (and failed axe
 * `target-size` at 320). Below the width where the selects fit beside the nav buttons they wrap
 * onto their own row, so the Month select keeps room for "September" at every width tested.
 */

const MIN_TARGET_PX = 24
/** Month select floor per viewport: 390 shrinks it (#356); 360 and 320 wrap it to full width. */
const WIDTHS = [
  { width: 390, minMonthPx: 48 },
  { width: 360, minMonthPx: 80 },
  { width: 320, minMonthPx: 80 },
]
const TOOLBAR = '[role="region"] > div:first-child'
const STORIES = [
  'default',
  'expanded-date',
  'fixed-window',
  'day-view',
  'four-day-view',
  'week-align-date',
  'selection',
  'phone-width',
]
const THEMES = [
  { name: 'dark', value: '!hex(09090b)' },
  { name: 'light', value: '!hex(ffffff)' },
]

for (const { width, minMonthPx } of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 844 } })
    for (const theme of THEMES) {
      for (const story of STORIES) {
        test(`toolbar fits ${width}px: ${story} (${theme.name})`, async ({ page }) => {
          await page.goto(
            `/iframe.html?id=data-weekcalendarview--${story}&viewMode=story&globals=backgrounds.value:${theme.value}`,
          )
          await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
          const toolbar = page.locator(TOOLBAR)
          await expect(toolbar.getByRole('button', { name: /^Next / })).toBeVisible()
          const m = await toolbar.evaluate((el) => {
            const buttons = [...el.querySelectorAll('button')].map((b) => {
              const r = b.getBoundingClientRect()
              return { name: b.textContent, left: r.left, right: r.right, w: r.width, h: r.height }
            })
            const month = el.querySelector('select[aria-label="Month"]')
            return {
              monthWidth: month === null ? 0 : month.getBoundingClientRect().width,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              buttons,
              viewport: document.documentElement.clientWidth,
            }
          })
          expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth)
          expect(m.monthWidth, 'Month select width').toBeGreaterThanOrEqual(minMonthPx)
          expect(m.buttons.length).toBeGreaterThanOrEqual(3)
          for (const b of m.buttons) {
            expect(b.left, `${b.name} left`).toBeGreaterThanOrEqual(0)
            expect(b.right, `${b.name} right`).toBeLessThanOrEqual(m.viewport)
            expect(b.w, `${b.name} width`).toBeGreaterThanOrEqual(MIN_TARGET_PX)
            expect(b.h, `${b.name} height`).toBeGreaterThanOrEqual(MIN_TARGET_PX)
          }
        })
      }
      test(`toolbar passes axe target-size at ${width}px (${theme.name})`, async ({ page }) => {
        await page.goto(
          `/iframe.html?id=data-weekcalendarview--default&viewMode=story&globals=backgrounds.value:${theme.value}`,
        )
        await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
        const results = await new AxeBuilder({ page })
          .include(TOOLBAR)
          .options({ rules: { 'target-size': { enabled: true } } })
          .analyze()
        expect(results.violations).toEqual([])
      })
    }
  })
}
