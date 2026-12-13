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
 * No container query: the wrap is plain flex-wrap, so the nav keeps its content width in a
 * shrink-to-fit parent (an inline-size container collapsed it to 16px there).
 */

const MIN_TARGET_PX = 24
/**
 * #377: the Month select shows "September" in full at every phone width, on one row or wrapped
 * (`oneRow: null` leaves the row count to the layout: the band's toolbar width decides it, and
 * what matters is that Month is never clipped). 360 and 320 must wrap (#361).
 */
const WIDTHS = [
  { width: 414, minMonthPx: 0, fullMonth: true, oneRow: null },
  { width: 400, minMonthPx: 0, fullMonth: true, oneRow: null },
  { width: 382, minMonthPx: 0, fullMonth: true, oneRow: null },
  { width: 412, minMonthPx: 0, fullMonth: true, oneRow: null },
  { width: 390, minMonthPx: 0, fullMonth: true, oneRow: null },
  { width: 360, minMonthPx: 0, fullMonth: true, oneRow: false },
  { width: 320, minMonthPx: 0, fullMonth: true, oneRow: false },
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

for (const { width, minMonthPx, fullMonth, oneRow } of WIDTHS) {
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
          await toolbar.getByRole('combobox', { name: 'Month' }).selectOption('8')
          await expect(toolbar.getByRole('button', { name: /^Next / })).toBeVisible()
          const m = await toolbar.evaluate((el) => {
            const buttons = [...el.querySelectorAll('button')].map((b) => {
              const r = b.getBoundingClientRect()
              return {
                name: b.textContent,
                top: r.top,
                left: r.left,
                right: r.right,
                w: r.width,
                h: r.height,
              }
            })
            const month = el.querySelector('select[aria-label="Month"]')
            // The width the select takes unconstrained: its widest label ("September") in full.
            const probe = month === null ? null : month.cloneNode(true)
            if (probe instanceof HTMLElement && month !== null) {
              probe.style.cssText = 'position:absolute;visibility:hidden;width:auto;min-width:auto'
              el.appendChild(probe)
            }
            const natural = probe instanceof HTMLElement ? probe.getBoundingClientRect().width : 0
            if (probe instanceof HTMLElement) probe.remove()
            return {
              naturalMonthWidth: natural,
              monthWidth: month === null ? 0 : month.getBoundingClientRect().width,
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
              buttons,
              viewport: document.documentElement.clientWidth,
            }
          })
          expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth)
          expect(m.monthWidth, 'Month select width').toBeGreaterThanOrEqual(minMonthPx)
          if (fullMonth) {
            expect(m.naturalMonthWidth, 'probe measured').toBeGreaterThan(60)
            expect(m.monthWidth, 'Month select shows "September" in full').toBeGreaterThanOrEqual(
              m.naturalMonthWidth - 1,
            )
          }
          expect(m.buttons.length).toBeGreaterThanOrEqual(3)
          const tops = new Set(m.buttons.map((b) => Math.round(b.top)))
          if (oneRow !== null) {
            expect(tops.size === 1, `one row: ${[...tops].join(', ')}`).toBe(oneRow)
          }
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

const NAV_STORY = '/iframe.html?id=data-calendarnavbar--default&viewMode=story'
const FIT_PARENTS = ['inline-block', 'w-fit', 'inline-flex', 'float-left']

const SHRINK_TO_FIT_FLOOR_PX = 300

test.describe('shrink-to-fit parents (#361)', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  for (const parent of FIT_PARENTS) {
    test(`standalone CalendarNavBar keeps its content width in a ${parent} parent`, async ({
      page,
    }) => {
      await page.goto(NAV_STORY)
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      const m = await page.evaluate((cls) => {
        const nav = document.querySelector('#storybook-root > *')
        if (!(nav instanceof HTMLElement)) throw new Error('nav not found')
        const host = document.createElement('div')
        // Inline styles: tests/ is outside Tailwind's content globs, so its classes are not built.
        if (cls === 'float-left') host.style.cssFloat = 'left'
        if (cls === 'w-fit') host.style.width = 'fit-content'
        if (cls === 'inline-block') host.style.display = 'inline-block'
        if (cls === 'inline-flex') host.style.display = 'inline-flex'
        nav.replaceWith(host)
        host.appendChild(nav)
        const buttons = [...nav.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
        return {
          navWidth: nav.getBoundingClientRect().width,
          floated: getComputedStyle(host).float,
          scrollWidth: nav instanceof HTMLElement ? nav.scrollWidth : 0,
          clientWidth: nav instanceof HTMLElement ? nav.clientWidth : 0,
          buttonWidths: buttons.map((b) => b.width),
        }
      }, parent)
      expect(m.navWidth).toBeGreaterThan(250)
      if (parent === 'float-left') expect(m.floated).toBe('left')
      expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth)
      for (const w of m.buttonWidths) expect(w).toBeGreaterThanOrEqual(MIN_TARGET_PX)
    })
  }

  test('WeekCalendarView in an inline-block parent is no narrower than on main', async ({
    page,
  }) => {
    await page.goto('/iframe.html?id=data-weekcalendarview--day-view&viewMode=story')
    await page.waitForSelector('#storybook-root:not([hidden]) [role="region"]', { timeout: 15_000 })
    const width = await page.evaluate(() => {
      const region = document.querySelector('[role="region"]')
      if (!(region instanceof HTMLElement)) throw new Error('region not found')
      const host = document.createElement('div')
      host.style.display = 'inline-block'
      region.replaceWith(host)
      host.appendChild(region)
      return region.getBoundingClientRect().width
    })
    // main renders this ~380px wide (383 with DejaVu, 380 on CI fonts); a contained nav shrank it
    // to 75px. The floor sits between the two so it catches the regression, not font metrics.
    expect(width).toBeGreaterThanOrEqual(SHRINK_TO_FIT_FLOOR_PX)
  })
})
