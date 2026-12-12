import { expect, test, type Locator, type Page } from '@playwright/test'
import { chipText, expectTitleFirst } from './chip-text'

/*
 * #337: on a one-line (under 30 minutes) chip the title comes first. 0.47.3 kept the start time
 * whole beside a title cut to its 2.15em claim ("N… 10:00"); now the time joins the line only
 * where the whole title fits beside it, else it wraps onto the clipped second line, and only a
 * title alone on its line ellipsizes. The time stays in the accessible name. Tall chips are
 * unchanged: title, time and location each on their own line.
 */

const TITLE_FIRST = 'data-calendareventchip--title-first'
const TRIGGERS = '[class*="[container-type:inline-size]"] > button'
/** The story's one-line chip whose title fits 120px alone but not beside its time. */
const TITLE = 'Water the garden'
/** Its start time and the time range its accessible name keeps. */
const TIME = '9:30'
const RANGE = '9:30–9:45 AM'
/** Chip widths the story draws, px. */
const ALONE_PX = 120
const BESIDE_PX = 240
const CUT_PX = [48, 72] as const
/** Stay clear of the wrap point itself when applying the room rule to a measured line. */
const RULE_MARGIN_PX = 0.5

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const
const VIEWPORTS = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
] as const

test.use({ timezoneId: 'America/New_York' })

async function openStory(page: Page, hex: string, isDark: boolean): Promise<void> {
  await page.goto(
    `/iframe.html?id=${TITLE_FIRST}&viewMode=story&globals=backgrounds.value:!hex(${hex})`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

interface Chip {
  readonly trigger: Locator
  readonly width: number
}

/** The story's chips titled `title` that are (or aren't) one line, in DOM order. */
async function chipsOf(page: Page, title: string, oneLine: boolean): Promise<Chip[]> {
  const triggers = page.locator(TRIGGERS)
  const out: Chip[] = []
  for (let i = 0; i < (await triggers.count()); i++) {
    const trigger = triggers.nth(i)
    const shown = await chipText(trigger)
    if (shown.title !== title || shown.oneLine !== oneLine) continue
    out.push({ trigger, width: (await trigger.locator('xpath=..').boundingBox())!.width })
  }
  return out
}

function at(chips: readonly Chip[], width: number): Locator {
  const found = chips.find((c) => Math.abs(c.width - width) < 1)
  expect(found, `a ${width}px chip`).toBeDefined()
  return found!.trigger
}

for (const viewport of VIEWPORTS) {
  for (const { theme, hex, isDark } of THEMES) {
    test.describe(`TitleFirst at ${viewport.width}px (${theme})`, () => {
      test.use({ viewport })

      test(`a 15-minute chip shows its whole title alone at ${ALONE_PX}px and with its time at ${BESIDE_PX}px`, async ({
        page,
      }) => {
        await openStory(page, hex, isDark)
        const chips = await chipsOf(page, TITLE, true)

        const alone = at(chips, ALONE_PX)
        const narrow = await chipText(alone)
        expect(narrow.truncated, 'title cut at 120px').toBe(false)
        expect(narrow.titleEndsCleanly).toBe(true)
        expect(narrow.time, 'time at 120px').toBe('gone')
        // The fixture is what the test claims: the title fits alone, but not beside its time.
        expect(narrow.timeRoomPx!).toBeLessThan(-RULE_MARGIN_PX)
        await expect(alone).toHaveAccessibleName(
          new RegExp(`^${TITLE}\\s*${TIME}\\s*,\\s*${RANGE}$`),
        )

        const wide = await chipText(at(chips, BESIDE_PX))
        expect(wide.truncated, 'title cut at 240px').toBe(false)
        expect(wide.time, 'time at 240px').toBe('whole')
      })

      test('narrower, the time goes first and then the title ellipsizes, never under a time', async ({
        page,
      }) => {
        await openStory(page, hex, isDark)
        const chips = await chipsOf(page, TITLE, true)
        for (const width of CUT_PX) {
          const shown = await chipText(at(chips, width))
          expect(shown.time, `${width}px time`).toBe('gone')
          expect(shown.truncated, `${width}px title`).toBe(true)
          expect(shown.firstCharShown, `${width}px first letter`).toBe(true)
          expect(shown.ellipsisFits, `${width}px ellipsis`).toBe(true)
        }
      })

      test('every one-line chip shows its time exactly where the whole title fits beside it', async ({
        page,
      }) => {
        await openStory(page, hex, isDark)
        const triggers = page.locator(TRIGGERS)
        let beside = 0
        let alone = 0
        for (let i = 0; i < (await triggers.count()); i++) {
          const shown = await chipText(triggers.nth(i))
          if (!shown.oneLine) continue
          const label = `${shown.title} (#${i})`
          expect(shown.time, label).not.toBe('cut')
          expectTitleFirst(shown, label)
          if (shown.time === 'whole') beside++
          else alone++
        }
        expect(beside).toBeGreaterThan(0)
        expect(alone).toBeGreaterThan(0)
      })

      test('a tall chip is unchanged: title, time and location on their own lines', async ({
        page,
      }) => {
        await openStory(page, hex, isDark)
        const chips = await chipsOf(page, TITLE, false)
        for (const width of [ALONE_PX, BESIDE_PX]) {
          const trigger = at(chips, width)
          const shown = await chipText(trigger)
          expect(shown.truncated, `${width}px title`).toBe(false)
          expect(shown.time, `${width}px time`).toBe('whole')
          await expect(trigger.getByText('Back yard'), `${width}px location`).toBeVisible()
        }
      })
    })
  }
}
