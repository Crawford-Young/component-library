import { expect, test, type Locator, type Page } from '@playwright/test'
import { chipText, expectTitleFirst } from './chip-text'
import { LINE_SHARE, SIDES, edgeLines, expectRingOnEverySide, tabOnto } from './chip-focus-ring'

/*
 * #289: on a phone, DenseWeek lays chips out 12-20px wide, too narrow for a title letter and an
 * ellipsis, so they showed cut glyphs. Every grid chip now either shows its title's first letter
 * and an ellipsis whole, or no text at all: a colour block whose
 * trigger keeps its accessible name, opens its popover, keeps its overlay edge (#287) and shows
 * its focus ring on all four sides (#288). Desktop is unchanged: no chip there loses its text.
 * #297 (0.47.2 blanked chips that had room): a chip shows its title wherever a first letter and
 * an ellipsis fit, so the ~27px Water overlays show "W…", and a locked chip's resting lock gives
 * way to its title, so the 41px locked Work shows "Work" and no lock; ~12px slivers stay blank.
 * #337: a one-line chip's start time shows only where the whole title fits beside it (whole or
 * gone, never cut), so at 1280px the 12:30 Water overlay shows "Water" alone, not "Wat… 12:30".
 * #362: a group whose columns would split under the title fit cascades instead, so at 390px the
 * Team A / Team B pair and Design review show "T…" / "D…" and no chip is a sliver; the 21.9px
 * nested Water reminder and Code review stay text-less.
 */

const DENSE_WEEK = 'data-weekcalendarview--dense-week'
const DENSE_DAY = 'data-weekcalendarview--dense-day'
/** Every timed grid chip's trigger: WeekCalendarView makes each chip an inline-size container. */
const TRIGGERS = '[class*="[container-type:inline-size]"] > button'
/** DenseWeek's 5-minute reminders drawn over a locked Work block at 390px are ~26.7px wide. */
const REMINDER_PX = { min: 26, max: 28 } as const
/** At 390px a chip narrower than this is a sliver, too narrow for any letter. */
const SLIVER_MAX_PX = 14
/** The letter claim at 10px text, px, and the side inset the trigger's reach leaves each side. */
const LETTER_CLAIM_PX = 21.5
const TEXT_INSET_PX = 2
/** Stay clear of the switch itself when applying the width rule to a measured box. */
const NARROW_RULE_MARGIN_PX = 0.5
/** DenseWeek events that start inside a locked Work block, so each is drawn over it (#268). */
const OVERLAY_TITLES = ['Water', 'Design review', 'Code review']

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1280, height: 900 }

const CASES = [
  // A 7-day week on a phone: the case #289 is about, so some chips must be colour blocks.
  { story: DENSE_WEEK, label: 'DenseWeek', viewport: PHONE, someTextless: true },
  { story: DENSE_WEEK, label: 'DenseWeek', viewport: DESKTOP, someTextless: false },
  // One wide day column: every chip has room for its title.
  { story: DENSE_DAY, label: 'DenseDay', viewport: PHONE, someTextless: false },
  { story: DENSE_DAY, label: 'DenseDay', viewport: DESKTOP, someTextless: false },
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

/** The accessible name Playwright's aria snapshot reports for `trigger`. */
async function accessibleName(trigger: Locator): Promise<string> {
  const snapshot = await trigger.ariaSnapshot()
  return /^- button "(.*)"/.exec(snapshot)![1]!
}

interface TextlessChip {
  readonly trigger: Locator
  readonly title: string
  readonly width: number
}

/** The story's text-less chips, in DOM order. */
async function textlessChips(page: Page): Promise<TextlessChip[]> {
  const triggers = page.locator(TRIGGERS)
  const out: TextlessChip[] = []
  for (let i = 0; i < (await triggers.count()); i++) {
    const trigger = triggers.nth(i)
    const shown = await chipText(trigger)
    if (!shown.textless) continue
    const width = (await trigger.locator('xpath=..').boundingBox())!.width
    out.push({ trigger, title: shown.title, width })
  }
  return out
}

for (const { theme, hex, isDark } of THEMES) {
  for (const { story, label, viewport, someTextless } of CASES) {
    test(`${label} at ${viewport.width}px (${theme}): every chip shows a letter and an ellipsis whole, or no text`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      await openStory(page, story, hex, isDark)
      const triggers = page.locator(TRIGGERS)
      const count = await triggers.count()
      expect(count).toBeGreaterThan(0)
      let textless = 0
      for (let i = 0; i < count; i++) {
        const shown = await chipText(triggers.nth(i))
        const at = `${shown.title} (#${i})`
        expect(shown.iconsWhole, `${at}: icons`).toBe(true)
        if (shown.textless) {
          textless++
          continue
        }
        expect(shown.firstCharShown, `${at}: first letter`).toBe(true)
        expect(shown.titleEndsCleanly, `${at}: title ends`).toBe(true)
        expect(shown.ellipsisFits, `${at}: ellipsis`).toBe(true)
        expect(shown.time, `${at}: time`).not.toBe('cut')
        expectTitleFirst(shown, at)
      }
      if (someTextless) expect(textless).toBeGreaterThan(0)
      else expect(textless).toBe(0)
    })
  }

  test(`DenseWeek at 390px (${theme}): reminders show "W…", locked Work its title without its lock, no slivers, chips under the claim no text`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE)
    await openStory(page, DENSE_WEEK, hex, isDark)
    const triggers = page.locator(TRIGGERS)
    let reminders = 0
    let work = 0
    let slivers = 0
    let narrowBlanks = 0
    for (let i = 0; i < (await triggers.count()); i++) {
      const trigger = triggers.nth(i)
      const shown = await chipText(trigger)
      const width = (await trigger.locator('xpath=..').boundingBox())!.width
      const at = `${shown.title} at ${width.toFixed(1)}px (#${i})`
      if (shown.title === 'Water' && width >= REMINDER_PX.min && width <= REMINDER_PX.max) {
        reminders++
        expect(shown.textless, `${at}: text-less`).toBe(false)
        expect(shown.firstCharShown, `${at}: first letter`).toBe(true)
        expect(shown.truncated, `${at}: cut short`).toBe(true)
        expect(shown.ellipsisFits, `${at}: ellipsis`).toBe(true)
      } else if (shown.title === 'Work') {
        work++
        expect(shown.textless, `${at}: text-less`).toBe(false)
        expect(shown.firstCharShown, `${at}: first letter`).toBe(true)
        expect(shown.ellipsisFits, `${at}: ellipsis`).toBe(true)
        // The resting lock gave way; ", locked" stays in the name.
        expect(shown.iconsShown, `${at}: resting lock`).toBe(0)
        await expect(trigger, at).toHaveAccessibleName(/, locked/)
      } else if (width < SLIVER_MAX_PX) {
        slivers++
        expect(shown.textless, `${at}: sliver text`).toBe(true)
      } else if (width < LETTER_CLAIM_PX + 2 * TEXT_INSET_PX - NARROW_RULE_MARGIN_PX) {
        // Every chip whose text area is under the claim is text-less, not just a fixed range.
        narrowBlanks++
        expect(shown.textless, `${at}: narrow chip text`).toBe(true)
      }
    }
    expect(reminders).toBeGreaterThan(0)
    expect(work).toBeGreaterThan(0)
    // #362: every overlay is held to the title fit or the slot clear of every title start.
    expect(slivers).toBe(0)
    // The 21.9px Water reminder nested in Lunch and Code review over Design review (#306, #362).
    expect(narrowBlanks).toBeGreaterThan(0)
  })

  test.describe(`DenseWeek text-less chips at 390px (${theme})`, () => {
    test('keep their accessible name, open their popover and keep the overlay edge', async ({
      page,
    }) => {
      // The names at desktop width, where every chip shows its text, in DOM order.
      await page.setViewportSize(DESKTOP)
      await openStory(page, DENSE_WEEK, hex, isDark)
      const triggers = page.locator(TRIGGERS)
      const names: string[] = []
      for (let i = 0; i < (await triggers.count()); i++) {
        names.push(await accessibleName(triggers.nth(i)))
      }

      await page.setViewportSize(PHONE)
      const background = await pageBackground(page)
      let overlays = 0
      for (let i = 0; i < (await triggers.count()); i++) {
        const trigger = triggers.nth(i)
        const shown = await chipText(trigger)
        if (!shown.textless) continue
        await expect(trigger, shown.title).toHaveAccessibleName(names[i]!)
        expect(names[i]!.startsWith(shown.title), shown.title).toBe(true)

        const dialog = page.getByRole('dialog', { name: shown.title })
        await trigger.click()
        await expect(dialog).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
        await trigger.focus()
        await page.keyboard.press('Enter')
        await expect(dialog).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()

        if (OVERLAY_TITLES.includes(shown.title)) {
          overlays++
          const edge = await trigger.locator('xpath=..').evaluate((el) => {
            const cs = getComputedStyle(el)
            return { style: cs.outlineStyle, width: cs.outlineWidth, colour: cs.outlineColor }
          })
          expect(edge, shown.title).toEqual({ style: 'solid', width: '1px', colour: background })
        }
      }
      expect(overlays).toBeGreaterThan(0)
    })

    test('show the focus ring on all four sides, tall and one-line', async ({ page }) => {
      await page.setViewportSize(PHONE)
      await openStory(page, DENSE_WEEK, hex, isDark)
      const chips = await textlessChips(page)
      // Code review, drawn over Design review: the tall chip still under the claim (#362).
      const tall = chips.find((c) => c.title === 'Code review')
      // The narrowest 5-minute reminder: a one-line chip at the 15-minute minimum height.
      const short = chips
        .filter((c) => c.title === 'Water')
        .sort((a, b) => a.width - b.width)
        .at(0)
      for (const [kind, found] of [
        ['tall', tall],
        ['one-line', short],
      ] as const) {
        expect(found, kind).toBeDefined()
        const chip = found!.trigger.locator('xpath=..')
        await chip.scrollIntoViewIfNeeded()
        // Control: at rest no side has a text-colour line, so the detector isn't reading text.
        const rest = await edgeLines(page, chip)
        for (const side of SIDES) {
          expect(rest[side].text, `${kind} at rest, ${side}`).toBeLessThan(LINE_SHARE)
        }
        await tabOnto(page, found!.trigger)
        expectRingOnEverySide(await edgeLines(page, chip), `${kind} text-less chip`)
      }
    })
  })
}
