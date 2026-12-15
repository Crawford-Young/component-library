import { expect, test, type Locator, type Page } from '@playwright/test'
import { AA_TEXT, contrast } from './contrast'

/*
 * #442, #453: the "N events continue" strip (#430) and the sleep-zone markers (#371) rest on
 * `--muted`. Their hover fill was `--item-hover`, which light theme sets to `--muted` itself, so a
 * hovered light control looked the same as a resting one. Hovered, each takes a fill of its own in
 * light theme, its text still AA on it; dark keeps `--item-hover` as before.
 */

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

const CONTROLS = [
  {
    label: 'the continuation summary',
    story: 'data-weekcalendarview--multi-day-continuation-many-days',
    name: /^5 events continue on Tuesday 5/,
    // The strip paints its hover fill on its root, under its lines (#448).
    painted: (button: Locator): Locator => button.locator('xpath=..'),
  },
  {
    label: 'a sleep-zone marker',
    story: 'data-weekcalendarview--fixed-window-sleep-events',
    name: '2 while asleep before 7am on Monday 4',
    painted: (button: Locator): Locator => button,
  },
] as const

type Rgb = [number, number, number]

const rgb = (css: string): Rgb => css.match(/\d+/g)!.slice(0, 3).map(Number) as Rgb

/** A token's colour, as the page resolves it in its current theme. */
function token(page: Page, name: string): Promise<string> {
  return page.evaluate((n) => {
    const probe = document.createElement('div')
    probe.style.backgroundColor = `rgb(var(${n}))`
    document.body.appendChild(probe)
    const out = getComputedStyle(probe).backgroundColor
    probe.remove()
    return out
  }, name)
}

for (const { theme, hex, isDark } of THEMES) {
  for (const c of CONTROLS) {
    test(`${theme}: hovering ${c.label} changes its fill, text AA on it`, async ({ page }) => {
      await page.goto(
        `/iframe.html?id=${c.story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`,
      )
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      const button = page.getByRole('button', { name: c.name })
      const painted = c.painted(button)
      const fill = (): Promise<string> =>
        painted.evaluate((el) => getComputedStyle(el).backgroundColor)
      const muted = await token(page, '--muted')
      expect(await fill()).toBe(muted)
      await button.scrollIntoViewIfNeeded()
      const box = (await button.boundingBox())!
      const viewport = page.viewportSize()!
      const top = Math.max(box.y, 0)
      const bottom = Math.min(box.y + box.height, viewport.height)
      await page.mouse.move(box.x + box.width / 2, (top + bottom) / 2)
      expect(await button.evaluate((el) => el.matches(':hover'))).toBe(true)
      // Settled: no fill transition caught mid-way.
      await painted.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
      const hovered = await fill()
      const text = await button.evaluate((el) => getComputedStyle(el).color)
      const at = JSON.stringify({ muted, hovered, text })
      if (isDark) {
        // Dark is unchanged: the hover fill is still `--item-hover`.
        expect(hovered, at).toBe(await token(page, '--item-hover'))
      } else {
        expect(hovered, at).not.toBe(muted)
      }
      expect(contrast(rgb(text), rgb(hovered)), at).toBeGreaterThanOrEqual(AA_TEXT)
    })
  }
}
