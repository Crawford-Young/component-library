import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * #287: in the NestedOverlay story, chips drawn on top of a same-colour host (Monday default
 * colour, Tuesday a `colorHex`) have a 1px edge in the page background, and on a narrow chip the
 * title wins: it shows at least one character, and the start time is whole or gone, never cut.
 */

const STORY = 'data-weekcalendarview--nested-overlay'
const OVERLAYS = [/^Water/, /^Stretch/, /^Reading hour/, /^Snack/, /^Check-in/, /^Survey walk/]
const HOSTS = [/^Studio block/, /^Field day/]
/** Sub-pixel slack when comparing layout boxes. */
const SLACK_PX = 0.5

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

const VIEWPORTS = [
  { name: '1280', viewport: { width: 1280, height: 900 }, timeMustShow: true },
  { name: '390', viewport: { width: 390, height: 844 }, timeMustShow: false },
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

interface ChipText {
  /** Rendered width of the title box, px. */
  readonly titleWidth: number
  /** The title's first character lies inside the title box and the chip's box. */
  readonly firstCharShown: boolean
  /** The title overflows its box but ends in an ellipsis, or it fits whole. */
  readonly titleEndsCleanly: boolean
  /** 'whole' inside every clipping box, 'gone' outside one, 'cut' partly in; null: no time. */
  readonly time: 'whole' | 'gone' | 'cut' | null
}

/** What the chip's title and start time actually show, read off real layout boxes. */
function chipText(trigger: Locator): Promise<ChipText> {
  return trigger.evaluate((button, slack) => {
    const inside = (r: DOMRect, box: DOMRect): boolean =>
      r.left >= box.left - slack &&
      r.right <= box.right + slack &&
      r.top >= box.top - slack &&
      r.bottom <= box.bottom + slack
    const apart = (r: DOMRect, box: DOMRect): boolean =>
      r.right <= box.left + slack ||
      r.left >= box.right - slack ||
      r.bottom <= box.top + slack ||
      r.top >= box.bottom - slack
    const chipBox = button.parentElement!.getBoundingClientRect()
    const title = button.querySelector<HTMLElement>('.font-semibold')!
    const titleBox = title.getBoundingClientRect()
    const range = document.createRange()
    const text = title.firstChild!
    range.setStart(text, 0)
    range.setEnd(text, 1)
    const firstChar = range.getBoundingClientRect()
    const firstCharShown =
      firstChar.width > 0 && inside(firstChar, titleBox) && inside(firstChar, chipBox)

    const timeEl = Array.from(button.querySelectorAll<HTMLElement>('span')).find((s) =>
      /^\d{1,2}:\d{2}$/.test(s.textContent ?? ''),
    )
    let time: ChipText['time'] = null
    if (timeEl !== undefined) {
      const r = timeEl.getBoundingClientRect()
      // Every ancestor up to the chip that clips its overflow is a box the time must clear.
      const clips: DOMRect[] = [chipBox]
      for (let el = timeEl.parentElement; el !== null && el !== button.parentElement;) {
        if (getComputedStyle(el).overflow !== 'visible') clips.push(el.getBoundingClientRect())
        el = el.parentElement
      }
      const shown = getComputedStyle(timeEl).visibility !== 'hidden' && r.width > 0
      if (!shown || clips.some((c) => apart(r, c))) time = 'gone'
      else if (clips.every((c) => inside(r, c)) && timeEl.scrollWidth <= timeEl.clientWidth + 1)
        time = 'whole'
      else time = 'cut'
    }
    const titleEndsCleanly =
      title.scrollWidth <= title.clientWidth + 1 ||
      getComputedStyle(title).textOverflow === 'ellipsis'
    return { titleWidth: titleBox.width, firstCharShown, titleEndsCleanly, time }
  }, SLACK_PX)
}

for (const { theme, hex, isDark } of THEMES) {
  for (const { name, viewport, timeMustShow } of VIEWPORTS) {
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
          expect(shown.titleWidth, String(chip)).toBeGreaterThan(0)
          expect(shown.firstCharShown, String(chip)).toBe(true)
          expect(shown.titleEndsCleanly, String(chip)).toBe(true)
          // Every chip in the story shows a start time: a null here means the lookup broke.
          expect(shown.time, String(chip)).not.toBeNull()
          expect(shown.time, String(chip)).not.toBe('cut')
          if (timeMustShow) expect(shown.time, String(chip)).toBe('whole')
        }
      })
    })
  }
}
