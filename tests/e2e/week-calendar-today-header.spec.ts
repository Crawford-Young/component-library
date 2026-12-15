import { expect, test, type Locator, type Page } from '@playwright/test'
import { AA_TEXT, contrast } from './contrast'

/*
 * #457: today's day header is filled to tell it from the other headers, which show the calendar's
 * `bg-card` (`--surface`). That fill was `--item-hover`, and light theme sets it to 244 on a 250
 * surface (1.05:1), so today's header looked like its neighbours. In light theme the fill now
 * differs from the neighbours by at least the step dark theme draws; dark keeps `--item-hover`.
 * Both the weekday label and the date stay AA on the fill. CarsickYak too (its stylesheet is
 * injected, since only its own foundation story imports it).
 */

const STORY = 'data-weekcalendarview--default'
/** Wednesday 6 May 2026, inside the story's week (`defaultWeekStart` 2026-05-04). */
const TODAY = new Date(2026, 4, 6, 12)
/**
 * The least contrast a light-theme today fill keeps against its neighbours. Measured before #457:
 * dark 1.19:1 (base) and 1.15:1 (CarsickYak), light 1.05:1 (base) and 1.21:1 (CarsickYak).
 */
const MIN_TODAY_STEP = 1.15

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const
const BRANDS = [
  { brand: 'base', carsickyak: false },
  { brand: 'CarsickYak', carsickyak: true },
] as const

type Rgb = [number, number, number]

const rgb = (css: string): Rgb => css.match(/\d+/g)!.slice(0, 3).map(Number) as Rgb

/** A token's colour, as the page resolves it in its current theme. */
function token(page: Page, name: string): Promise<string> {
  return page.evaluate((n) => {
    const probe = document.createElement('div')
    probe.style.backgroundColor = `rgb(var(${n}))`
    document.documentElement.appendChild(probe)
    const out = getComputedStyle(probe).backgroundColor
    probe.remove()
    return out
  }, name)
}

/** The fill an element shows: its own background, else the nearest painted ancestor's. */
function shownFill(el: Locator): Promise<string> {
  return el.evaluate((node) => {
    for (let n: Element | null = node; n; n = n.parentElement) {
      const bg = getComputedStyle(n).backgroundColor
      if (bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg
    }
    return 'rgb(255, 255, 255)'
  })
}

for (const { theme, hex, isDark } of THEMES) {
  for (const { brand, carsickyak } of BRANDS) {
    test(`${theme} ${brand}: today's day header stands out from its neighbours, text AA`, async ({
      page,
    }) => {
      await page.clock.setFixedTime(TODAY)
      await page.goto(
        `/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`,
      )
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      if (carsickyak) {
        await page.addStyleTag({ path: 'src/styles/themes/carsickyak.css' })
        await page.evaluate(() => document.documentElement.classList.add('theme-carsickyak'))
      }
      const today = page.getByRole('button', { name: /^Wed 6$/ })
      const neighbour = page.getByRole('button', { name: /^Tue 5$/ })
      const fill = await shownFill(today)
      const around = await shownFill(neighbour)
      const date = await today
        .locator('div')
        .last()
        .evaluate((el) => getComputedStyle(el).color)
      const label = await today.evaluate((el) => getComputedStyle(el).color)
      const step = contrast(rgb(fill), rgb(around))
      const at = JSON.stringify({ fill, around, step: step.toFixed(3), date, label })
      test.info().annotations.push({ type: 'today header', description: at })
      if (isDark) {
        // Dark is unchanged: today is still `--item-hover`.
        expect(fill, at).toBe(await token(page, '--item-hover'))
      } else {
        expect(step, at).toBeGreaterThanOrEqual(MIN_TODAY_STEP)
      }
      expect(contrast(rgb(date), rgb(fill)), at).toBeGreaterThanOrEqual(AA_TEXT)
      expect(contrast(rgb(label), rgb(fill)), at).toBeGreaterThanOrEqual(AA_TEXT)
    })
  }
}
