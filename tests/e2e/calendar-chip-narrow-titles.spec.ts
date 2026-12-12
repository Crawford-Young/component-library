import { expect, test, type Locator, type Page } from '@playwright/test'
import { chipText, type ChipText } from './chip-text'

/*
 * #297: a chip shows its title wherever its claim (a first glyph and an ellipsis: 2.15em, 2.4em for
 * an emoji) fits in its text area, inside the focus ring's 3px bands; a locked chip's resting lock
 * gives way to the title; only a chip under the claim is a colour block. The thresholds are in em,
 * so they follow the chip's own text size. Sweeping each NarrowTitles chip from 8px to past its
 * claim, at the default 10px text and at 14px (a consumer `className` such as `text-sm`), every
 * width shows no text, then the title (a first glyph and an ellipsis whole, clear of the lock);
 * never a cut glyph, and never a colour block with room for the claim.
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
        expect(chips.length).toBe(4)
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
