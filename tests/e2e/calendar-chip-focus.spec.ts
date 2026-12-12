import { expect, test, type Locator, type Page } from '@playwright/test'
import { LINE_SHARE, SIDES, edgeLines, expectRingOnEverySide, tabOnto } from './chip-focus-ring'

/*
 * #288: a keyboard-focused calendar chip shows its focus ring on all four sides. The chip root
 * clips its text (`overflow-hidden`), and the trigger fills it top to bottom, so a ring drawn
 * outside the trigger lost its top and bottom. This reads real pixels (`chip-focus-ring.ts`).
 */

const CHIP_STORY = 'data-calendareventchip--focus-ring'
const WEEK = 'data-weekcalendarview--default'
const CUSTOM = 'data-weekcalendarview--custom-colors'
const NESTED = 'data-weekcalendarview--nested-overlay'
const SELECTION = 'data-weekcalendarview--selection'

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

// Story fixtures are local wall-clock times; pin the zone as playwright.config.ts does.
test.use({ timezoneId: 'America/New_York', deviceScaleFactor: 2 })

async function openStory(page: Page, story: string, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

function chipOf(page: Page, name: RegExp): { trigger: Locator; chip: Locator } {
  const trigger = page.getByRole('button', { name })
  return { trigger, chip: trigger.locator('xpath=..') }
}

const CHIP_CASES = [
  { label: 'standalone, default colour', story: CHIP_STORY, name: /^Default colour/ },
  { label: 'standalone, colorHex', story: CHIP_STORY, name: /^Custom colour/ },
  { label: 'standalone, overlay', story: CHIP_STORY, name: /^Overlay/ },
  { label: 'week, named colour', story: WEEK, name: /^Design review/ },
  { label: 'week, colorHex', story: CUSTOM, name: /^Sunrise run/ },
  { label: 'week, overlay', story: NESTED, name: /^Reading hour/ },
  { label: 'week, 15-minute overlay', story: NESTED, name: /^Water/ },
] as const

for (const { theme, hex, isDark } of THEMES) {
  for (const { label, story, name } of CHIP_CASES) {
    test(`focused chip shows its ring on all four sides: ${label} (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await openStory(page, story, hex, isDark)
      const { trigger, chip } = chipOf(page, name)
      await chip.scrollIntoViewIfNeeded()

      // Control: at rest no side has a text-colour line, so the detector isn't reading text.
      const rest = await edgeLines(page, chip)
      for (const side of SIDES) expect(rest[side].text, `at rest, ${side}`).toBeLessThan(LINE_SHARE)

      await tabOnto(page, trigger)
      expectRingOnEverySide(await edgeLines(page, chip), label)
    })
  }

  test(`a focused cluster button shows its ring on all four sides (${theme})`, async ({ page }) => {
    await openStory(page, CHIP_STORY, hex, isDark)
    const quickEdit = page
      .getByRole('button', { name: /^Default colour/ })
      .locator('xpath=..')
      .getByRole('button', { name: 'Quick edit' })
    await tabOnto(page, quickEdit)
    expectRingOnEverySide(await edgeLines(page, quickEdit), 'Quick edit')
  })

  test(`an overlay chip keeps its edge and a selected chip its ring while focused (${theme})`, async ({
    page,
  }) => {
    await openStory(page, NESTED, hex, isDark)
    const overlay = chipOf(page, /^Reading hour/)
    await tabOnto(page, overlay.trigger)
    await expect(overlay.chip).toHaveCSS('outline-style', 'solid')
    await expect(overlay.chip).toHaveCSS('outline-width', '1px')

    await openStory(page, SELECTION, hex, isDark)
    const selected = chipOf(page, /^Standup/)
    await tabOnto(page, selected.trigger)
    await page.keyboard.press('Control+Enter')
    await expect(selected.trigger).toHaveAccessibleName(/, selected/)
    const layers = await selected.chip.evaluate((el) =>
      (getComputedStyle(el).boxShadow.match(/rgba?\([^)]+\)[^,]*/g) ?? []).map((l) => l.trim()),
    )
    // The selected ring is outset (no `inset`), the focus bands are inset.
    expect(layers.filter((l) => !l.endsWith('inset') && !/0px 0px 0px 0px$/.test(l))).not.toEqual(
      [],
    )
    expect(layers.filter((l) => l.endsWith('inset'))).toHaveLength(2)
    expectRingOnEverySide(await edgeLines(page, selected.chip), 'selected')
  })
}
