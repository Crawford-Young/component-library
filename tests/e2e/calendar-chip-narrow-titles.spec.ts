import { expect, test, type Locator, type Page } from '@playwright/test'
import { chipText, expectTitleFirst, type ChipText } from './chip-text'

/*
 * #297: a chip shows its title wherever its claim (a first glyph and an ellipsis: 2.15em, 2.4em for
 * an emoji) fits in its text area, inside the focus ring's 3px bands; a locked chip's resting lock
 * gives way to the title; only a chip under the claim is a colour block. The thresholds are in em,
 * so they follow the chip's own text size. Sweeping each NarrowTitles chip from 8px to past its
 * claim, at the default 10px text and at 14px (a consumer `className` such as `text-sm`), every
 * width shows no text, then the title (a first glyph and an ellipsis whole, clear of the lock);
 * never a cut glyph, and never a colour block with room for the claim. On the one-line "Walk" row
 * the start time shows only where the whole title fits beside it (#337).
 */

const NARROW_TITLES = 'data-calendareventchip--narrow-titles'
const TRIGGERS = '[class*="[container-type:inline-size]"] > button'
/** The first width swept, px: under every chip's side padding plus a glyph. */
const MIN_WIDTH_PX = 8
/** Past the widest claim, in em of the chip text: a locked emoji's 2.4em + 1rem + padding. */
const MAX_WIDTH_EM = 6
const FONT_SIZES_PX = [10, 14] as const
/** Where narrow text starts, inside each side of the chip: 4px padding less the 2px reach. */
const TEXT_INSET_PX = 2
/** The claim, in em: a first letter and an ellipsis; an emoji is wider. */
const CLAIM_EM = { letter: 2.15, emoji: 2.4 } as const

type State = 'textless' | 'text'
const ORDER: readonly State[] = ['textless', 'text']

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 900 } })

async function openStory(page: Page): Promise<void> {
  await page.goto(`/iframe.html?id=${NARROW_TITLES}&viewMode=story`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

/** Each row's widest chip (one per event), the one the sweep resizes. */
async function rowChips(page: Page): Promise<Locator[]> {
  const triggers = page.locator(TRIGGERS)
  const count = await triggers.count()
  const titles = new Map<string, Locator>()
  for (let i = 0; i < count; i++) {
    titles.set((await chipText(triggers.nth(i))).title, triggers.nth(i))
  }
  return [...titles.values()]
}

/**
 * Sets the chip's text size and its wrapper's width (the chip fills its wrapper). The wrapper's
 * height scales with the text, so a one-line chip still holds its line at 14px.
 */
function resize(trigger: Locator, fontPx: number, widthPx: number): Promise<void> {
  return trigger.evaluate(
    (button, { font, width, base }) => {
      const chip = button.parentElement!
      const wrapper = chip.parentElement!
      wrapper.dataset.baseHeight ??= String(wrapper.getBoundingClientRect().height)
      chip.style.fontSize = `${font}px`
      wrapper.style.width = `${width}px`
      wrapper.style.height = `${(Number(wrapper.dataset.baseHeight) * font) / base}px`
    },
    { font: fontPx, width: widthPx, base: FONT_SIZES_PX[0] },
  )
}

/** The accessible name Playwright's aria snapshot reports for `trigger`. */
async function accessibleName(trigger: Locator): Promise<string> {
  const snapshot = await trigger.ariaSnapshot()
  return /^- button "(.*)"/.exec(snapshot)![1]!
}

function stateOf(shown: ChipText): State {
  return shown.textless ? 'textless' : 'text'
}

function expectClean(shown: ChipText, at: string): void {
  expect(shown.iconsWhole, `${at}: icons`).toBe(true)
  if (shown.textless) return
  expect(shown.textClearOfIcons, `${at}: text under the lock`).toBe(true)
  expect(shown.firstCharShown, `${at}: first glyph`).toBe(true)
  expect(shown.titleEndsCleanly, `${at}: title ends`).toBe(true)
  expect(shown.ellipsisFits, `${at}: ellipsis`).toBe(true)
  expect(shown.time, `${at}: time`).not.toBe('cut')
  expectTitleFirst(shown, at)
}

/** Fractional-width probe around the text-less to title switch (#306), in px of chip width. */
const SEAM_WINDOW_PX = 0.1
const SEAM_STEP_PX = 0.005
/** How far the bisected switch may sit from claim + 2 x the text inset (the 4.02px edge's epsilon). */
const SWITCH_TOLERANCE_PX = 0.05
/** Bisection stops this close to the switch. */
const SEAM_RESOLUTION_PX = 0.001

/** The narrowest width at which `trigger`'s chip shows its title, found by bisection. */
async function titleStartsAt(trigger: Locator, fontPx: number): Promise<number> {
  let lo = MIN_WIDTH_PX
  let hi = MAX_WIDTH_EM * fontPx
  while (hi - lo > SEAM_RESOLUTION_PX) {
    const mid = (lo + hi) / 2
    await resize(trigger, fontPx, mid)
    if ((await chipText(trigger)).textless) lo = mid
    else hi = mid
  }
  return hi
}

const COLOR_MODES = [
  { name: 'normal colours', forcedColors: 'none' },
  { name: 'forced colours', forcedColors: 'active' },
] as const

for (const { name: mode, forcedColors } of COLOR_MODES) {
  test.describe(mode, () => {
    test.use({ forcedColors })
    for (const fontPx of FONT_SIZES_PX) {
      test(`NarrowTitles at ${fontPx}px text: every width shows the title or no text, never a cut glyph`, async ({
        page,
      }) => {
        await openStory(page)
        const chips = await rowChips(page)
        expect(chips.length).toBe(5)
        for (const trigger of chips) {
          // The name with the whole title showing, at the widest width.
          await resize(trigger, fontPx, MAX_WIDTH_EM * fontPx)
          const name = await accessibleName(trigger)
          const seen = new Set<State>()
          let last = 0
          for (let width = MIN_WIDTH_PX; width <= MAX_WIDTH_EM * fontPx; width++) {
            await resize(trigger, fontPx, width)
            const shown = await chipText(trigger)
            const at = `${shown.title} at ${width}px`
            expectClean(shown, at)
            const state = stateOf(shown)
            seen.add(state)
            // Widening never goes back: a colour block, then the title.
            expect(
              ORDER.indexOf(state),
              `${at}: ${state} after ${ORDER[last]}`,
            ).toBeGreaterThanOrEqual(last)
            last = ORDER.indexOf(state)
            // A colour block only where the text area can't hold the claim (0.47.2 blanked more).
            if (state === 'textless') {
              const claim =
                (/^\p{Extended_Pictographic}/u.test(shown.title)
                  ? CLAIM_EM.emoji
                  : CLAIM_EM.letter) * fontPx
              expect(width - 2 * TEXT_INSET_PX, `${at}: blank with room`).toBeLessThan(claim)
            }
            // Text-less or not, the name stays the whole title and time at every width.
            await expect(trigger, at).toHaveAccessibleName(name)
          }
          expect([...seen], name).toEqual(ORDER)
        }
      })
    }
  })
}

for (const fontPx of FONT_SIZES_PX) {
  test(`NarrowTitles at ${fontPx}px text: a locked chip's lock gives way wherever its title shows, with no cut glyph, at the text-less seam`, async ({
    page,
  }) => {
    await openStory(page)
    let locked = 0
    for (const trigger of await rowChips(page)) {
      await resize(trigger, fontPx, MAX_WIDTH_EM * fontPx)
      if (!/, locked$/.test(await accessibleName(trigger))) continue
      locked++
      const start = await titleStartsAt(trigger, fontPx)
      const claim =
        (/^\p{Extended_Pictographic}/u.test((await chipText(trigger)).title)
          ? CLAIM_EM.emoji
          : CLAIM_EM.letter) * fontPx
      expect(
        Math.abs(start - (claim + 2 * TEXT_INSET_PX)),
        `switch ${start.toFixed(3)}px vs claim ${claim}px + ${2 * TEXT_INSET_PX}px`,
      ).toBeLessThan(SWITCH_TOLERANCE_PX)
      for (let d = -SEAM_WINDOW_PX; d <= SEAM_WINDOW_PX; d += SEAM_STEP_PX) {
        const width = start + d
        await resize(trigger, fontPx, width)
        const shown = await chipText(trigger)
        const at = `${shown.title} at ${width.toFixed(3)}px (switch ${start.toFixed(3)}px)`
        expectClean(shown, at)
        // Exactly one band at every width: the lock gives way wherever the title shows and a
        // colour block keeps its lock, with no step where both or neither apply (#329).
        expect(shown.iconsShown, at).toBe(shown.textless ? 1 : 0)
      }
    }
    // The letter "Work" and the emoji "🍵 Tea" (2.15em and 2.4em pairs).
    expect(locked).toBe(2)
  })
}
