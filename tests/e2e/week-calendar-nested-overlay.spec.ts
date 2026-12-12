import { expect, test, type Locator, type Page } from '@playwright/test'
import { chipText, expectTitleFirst } from './chip-text'

/*
 * #287: in the NestedOverlay story, chips drawn on top of a same-colour host (Monday default
 * colour, Tuesday a `colorHex`) have a 1px edge in the page background, and on a narrow chip the
 * title wins: it shows at least one character, and the start time is whole or gone, never cut;
 * on a one-line chip the time shows only where the whole title fits beside it (#337).
 * No chip here is too narrow for a letter and an ellipsis (the colour blocks of #289 are in
 * `week-calendar-narrow-chip.spec.ts`): at 390px each ~27px overlay shows its first letter and an
 * ellipsis, "W…" (#297, a regression in 0.47.2, which blanked them); at desktop width every chip
 * shows its text.
 */

const STORY = 'data-weekcalendarview--nested-overlay'
const OVERLAYS = [/^Water/, /^Stretch/, /^Reading hour/, /^Snack/, /^Check-in/, /^Survey walk/]
const HOSTS = [/^Studio block/, /^Field day/]

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

const VIEWPORTS = [
  { name: '1280', viewport: { width: 1280, height: 900 }, timeMustShow: true, overlaysCut: false },
  // Each overlay is ~27px wide: room for a first letter and an ellipsis, not the whole title.
  { name: '390', viewport: { width: 390, height: 844 }, timeMustShow: false, overlaysCut: true },
  // A little wider than at 390, so #287's narrow title-wins claim is also tested on overlays
  // that have their full side padding back.
  { name: '420', viewport: { width: 420, height: 844 }, timeMustShow: false, overlaysCut: false },
] as const

// The story's fixtures are local wall-clock times; pin the zone as playwright.config.ts does.
test.use({ timezoneId: 'America/New_York' })

async function openStory(page: Page, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

/** `--background` as computed style writes a colour, e.g. `rgb(9, 9, 11)`. */
function pageBackground(page: Page): Promise<string> {
  return page.evaluate(() => {
    const probe = document.createElement('div')
    probe.style.color = `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--background')})`
    document.body.appendChild(probe)
    const colour = getComputedStyle(probe).color
    probe.remove()
    return colour
  })
}

function chipOf(page: Page, name: RegExp): Locator {
  return page.getByRole('button', { name }).locator('xpath=..')
}

for (const { theme, hex, isDark } of THEMES) {
  for (const { name, viewport, timeMustShow, overlaysCut } of VIEWPORTS) {
    test.describe(`NestedOverlay at ${name}px (${theme})`, () => {
      test.use({ viewport })

      test('a chip drawn over its host has a 1px edge in the page background', async ({ page }) => {
        await openStory(page, hex, isDark)
        const background = await pageBackground(page)
        expect(background).toBe(isDark ? 'rgb(9, 9, 11)' : 'rgb(255, 255, 255)')
        for (const overlay of OVERLAYS) {
          const edge = await chipOf(page, overlay).evaluate((el) => {
            const cs = getComputedStyle(el)
            return { style: cs.outlineStyle, width: cs.outlineWidth, colour: cs.outlineColor }
          })
          expect(edge, String(overlay)).toEqual({
            style: 'solid',
            width: '1px',
            colour: background,
          })
        }
        for (const host of HOSTS) {
          const style = await chipOf(page, host).evaluate((el) => getComputedStyle(el).outlineStyle)
          expect(style, String(host)).toBe('none')
        }
      })

      test('the title shows; the time is whole or gone, never cut', async ({ page }) => {
        await openStory(page, hex, isDark)
        for (const chip of [...OVERLAYS, ...HOSTS]) {
          const shown = await chipText(page.getByRole('button', { name: chip }))
          expect(shown.textless, `${String(chip)}: text-less`).toBe(false)
          // "W…": the first letter and the ellipsis both whole (below).
          if (overlaysCut && OVERLAYS.includes(chip)) {
            expect(shown.truncated, `${String(chip)}: cut short`).toBe(true)
          }
          expect(shown.titleWidth, String(chip)).toBeGreaterThan(0)
          expect(shown.firstCharShown, String(chip)).toBe(true)
          expect(shown.titleEndsCleanly, String(chip)).toBe(true)
          expect(shown.ellipsisFits, String(chip)).toBe(true)
          // Every chip in the story shows a start time: a null here means the lookup broke.
          expect(shown.time, String(chip)).not.toBeNull()
          expect(shown.time, String(chip)).not.toBe('cut')
          if (timeMustShow) expect(shown.time, String(chip)).toBe('whole')
          expectTitleFirst(shown, String(chip))
        }
      })
    })
  }
}
