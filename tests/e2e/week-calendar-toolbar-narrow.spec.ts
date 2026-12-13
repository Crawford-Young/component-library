import { expect, test } from '@playwright/test'

/*
 * #356: the toolbar row (CalendarNavBar) overflowed a 390px viewport (the ExpandedDate story by
 * 9px) and clipped the next button. At 390px it must fit its own box, and every nav button must
 * be fully on screen and at least 24px square (axe `target-size`). The Month select gives up
 * width but stays readable ("May" in full; long months clip).
 */

const VIEWPORT = { width: 390, height: 844 }
const MIN_TARGET_PX = 24
/** The Month select measures ~72px at 390px; below this it would show no readable label. */
const MIN_MONTH_SELECT_PX = 48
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

test.use({ viewport: VIEWPORT })

for (const theme of THEMES) {
  for (const story of STORIES) {
    test(`toolbar fits 390px: ${story} (${theme.name})`, async ({ page }) => {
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
      expect(m.monthWidth, 'Month select width').toBeGreaterThanOrEqual(MIN_MONTH_SELECT_PX)
      expect(m.buttons.length).toBeGreaterThanOrEqual(3)
      for (const b of m.buttons) {
        expect(b.left, `${b.name} left`).toBeGreaterThanOrEqual(0)
        expect(b.right, `${b.name} right`).toBeLessThanOrEqual(m.viewport)
        expect(b.w, `${b.name} width`).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.h, `${b.name} height`).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      }
    })
  }
}
