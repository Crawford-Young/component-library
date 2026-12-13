import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { chipText } from './chip-text'

/*
 * #362: in a 390px phone's 7-day grid (a 310px frame, ~37px columns) two events starting together
 * were split in halves, ~17px chips too narrow for any title: two blank colour strips. The pair now
 * cascades: the first by tie order (Gym) keeps the column, and Run is drawn over it, wide enough
 * for its title and clear of Gym's title start. Both stay reachable by pointer and keyboard. Where
 * the column has room for two titles (a 640px grid or wider) the pair still splits in halves.
 */

const STORY = 'data-weekcalendarview--narrow-overlap'
const GROUPS_STORY = 'data-weekcalendarview--narrow-overlap-groups'
/** A 600px grid: ~77px columns, clear of the 84px three titles need. */
const THREE_FRAME_PX = 600
/** A grid whose columns (~58px) split a pair into halves just under an emoji title's 30px. */
const EMOJI_FRAME_PX = 460
const FRAME = '[data-testid="narrow-frame"]'
const GROUPS_FRAME = '[data-testid="groups-frame"]'
const WIDE_FRAMES_PX = [640, 1280] as const
/** Sub-pixel slack when comparing layout boxes. */
const SLACK_PX = 0.5

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

// The story's fixtures are local wall-clock times; pin the zone as playwright.config.ts does.
test.use({ timezoneId: 'America/New_York' })

async function openStory(
  page: Page,
  hex: string,
  isDark: boolean,
  story: string = STORY,
): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

async function setFrame(page: Page, frame: string, px: number): Promise<void> {
  await page.locator(frame).evaluate((el, w) => ((el as HTMLElement).style.width = `${w}px`), px)
}

function trigger(page: Page, title: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^${title}`) })
}

interface Box {
  readonly left: number
  readonly right: number
  readonly width: number
}

function chipBox(page: Page, title: string): Promise<Box> {
  return trigger(page, title)
    .locator('xpath=..')
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { left: r.left, right: r.right, width: r.width }
    })
}

for (const { theme, hex, isDark } of THEMES) {
  test.describe(`NarrowOverlap (${theme})`, () => {
    test.describe('in a 310px frame', () => {
      test.use({ viewport: { width: 390, height: 844 } })

      test('cascades the pair so a title shows', async ({ page }) => {
        await openStory(page, hex, isDark)
        const shown = await Promise.all(['Gym', 'Run'].map((t) => chipText(trigger(page, t))))
        const titled = shown.filter((s) => !s.textless && s.titleWidth > 0 && s.firstCharShown)
        expect(titled.map((s) => s.title)).not.toEqual([])
        // The chip on top is the one wide enough for its title.
        expect(shown[1]!.textless, 'Run text-less').toBe(false)
        expect(shown[1]!.ellipsisFits, 'Run ellipsis').toBe(true)

        const gym = await chipBox(page, 'Gym')
        const run = await chipBox(page, 'Run')
        // Not halves: Gym keeps the column and Run is drawn over its right part.
        expect(gym.width).toBeGreaterThan(run.width + SLACK_PX)
        expect(run.left).toBeGreaterThan(gym.left + SLACK_PX)
        expect(run.left).toBeLessThan(gym.right)
      })

      test('both chips stay clickable and focusable', async ({ page }) => {
        await openStory(page, hex, isDark)
        const run = await chipBox(page, 'Run')
        // Gym's trigger (inside its chip's side padding) is reachable left of Run, where nothing
        // covers it.
        const gymTrigger = (await trigger(page, 'Gym').boundingBox())!
        expect(run.left).toBeGreaterThan(gymTrigger.x + 1)
        const targets = [
          { title: 'Gym', x: (run.left - gymTrigger.x) / 2 },
          { title: 'Run', x: run.width / 2 },
        ]
        for (const { title, x } of targets) {
          const button = trigger(page, title)
          await button.click({ position: { x, y: 10 } })
          await expect(page.getByRole('dialog', { name: title })).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(page.getByRole('dialog', { name: title })).toBeHidden()
          await button.focus()
          await expect(button).toBeFocused()
        }
      })

      test('expanding the day header splits the pair again', async ({ page }) => {
        await openStory(page, hex, isDark)
        const before = [await chipBox(page, 'Gym'), await chipBox(page, 'Run')]
        expect(before[0]!.width).toBeGreaterThan(before[1]!.width + SLACK_PX)
        await page.getByRole('button', { name: /^Mon/, pressed: false }).click()
        // The column widens to 3fr, wide enough for two titles: halves, side by side.
        await expect
          .poll(async () => {
            const [gym, run] = [await chipBox(page, 'Gym'), await chipBox(page, 'Run')]
            return Math.abs(gym.width - run.width) < SLACK_PX && run.left >= gym.right - SLACK_PX
          })
          .toBe(true)
        for (const title of ['Gym', 'Run']) {
          const shown = await chipText(trigger(page, title))
          expect(shown.textless, `${title} text-less`).toBe(false)
        }
      })

      test('has no axe violations', async ({ page }) => {
        await openStory(page, hex, isDark)
        const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()
        expect(results.violations).toEqual([])
      })
    })

    test.describe('in a wide frame', () => {
      test.use({ viewport: { width: 1400, height: 900 } })

      for (const framePx of WIDE_FRAMES_PX) {
        test(`keeps the halves split at ${framePx}px`, async ({ page }) => {
          await openStory(page, hex, isDark)
          await page
            .locator(FRAME)
            .evaluate((el, px) => ((el as HTMLElement).style.width = `${px}px`), framePx)
          // The view lays out again once it measures the wider columns.
          await expect
            .poll(async () => {
              const [gym, run] = [await chipBox(page, 'Gym'), await chipBox(page, 'Run')]
              return Math.abs(gym.width - run.width) < SLACK_PX && run.left >= gym.right
            })
            .toBe(true)
          for (const title of ['Gym', 'Run']) {
            const shown = await chipText(trigger(page, title))
            expect(shown.textless, `${title} text-less`).toBe(false)
          }
        })
      }
    })

    // #367: groups of 3 (pinned at 600px, ~77px columns) and 4 (the story's 640px grid, ~83px).
    test.describe('same-start groups in a narrow grid', () => {
      test.use({ viewport: { width: 1400, height: 900 } })

      test('cascades three, every title showing', async ({ page }) => {
        await openStory(page, hex, isDark, GROUPS_STORY)
        // ~77px columns: three at 28px a title need 84, so the group cascades rather than
        // splitting into strips (the first keeps the column, the rest are drawn over it).
        await setFrame(page, GROUPS_FRAME, THREE_FRAME_PX)
        const titles = ['Gym', 'Run', 'Yoga']
        // Poll: a read straight after the resize can still see the 640px layout.
        await expect
          .poll(async () => {
            const boxes = await Promise.all(titles.map((t) => chipBox(page, t)))
            return (
              boxes[0]!.width > boxes[2]!.width + SLACK_PX &&
              boxes.slice(1).every((box) => box.left > boxes[0]!.left)
            )
          })
          .toBe(true)
        for (const title of titles) {
          const shown = await chipText(trigger(page, title))
          expect(shown.textless, `${title} text-less`).toBe(false)
          expect(shown.ellipsisFits, `${title} ellipsis`).toBe(true)
        }
      })

      test('cascades four, the top one showing its title and every one reachable', async ({
        page,
      }) => {
        await openStory(page, hex, isDark, GROUPS_STORY)
        const titles = ['Swim', 'Bike', 'Read', 'Cook']
        const boxes = await Promise.all(titles.map((t) => chipBox(page, t)))
        // Not quarters: the first keeps the column and the rest are drawn over it.
        expect(boxes[0]!.width).toBeGreaterThan(boxes[3]!.width + SLACK_PX)
        for (const box of boxes.slice(1)) expect(box.left).toBeGreaterThan(boxes[0]!.left)
        const top = await chipText(trigger(page, 'Cook'))
        expect(top.textless, 'Cook text-less').toBe(false)
        expect(top.ellipsisFits, 'Cook ellipsis').toBe(true)
        // Each chip's own trigger opens its popover and takes focus.
        for (const title of titles) {
          const button = trigger(page, title)
          await button.focus()
          await expect(button).toBeFocused()
          await page.keyboard.press('Enter')
          await expect(page.getByRole('dialog', { name: title })).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(page.getByRole('dialog', { name: title })).toBeHidden()
          // Closing hands focus back to the trigger; wait for it before moving on.
          await expect(button).toBeFocused()
        }
      })

      test('cascades an emoji-first pair where halves are under its 30px claim', async ({
        page,
      }) => {
        await openStory(page, hex, isDark, GROUPS_STORY)
        await setFrame(page, GROUPS_FRAME, EMOJI_FRAME_PX)
        // Halves of this column are under 30px but over 28px: a fixed 28px floor would split the
        // pair and leave the emoji chip text-less.
        await expect
          .poll(async () => {
            const [rest, lap] = [await chipBox(page, 'Rest'), await chipBox(page, '🏃')]
            return rest.width - lap.width > SLACK_PX && lap.left > rest.left
          })
          .toBe(true)
        const lap = await chipText(trigger(page, '🏃'))
        expect(lap.textless, 'emoji chip text-less').toBe(false)
        expect(lap.firstCharShown, 'emoji shown').toBe(true)
      })

      test('has no axe violations', async ({ page }) => {
        await openStory(page, hex, isDark, GROUPS_STORY)
        const results = await new AxeBuilder({ page }).include('#storybook-root').analyze()
        expect(results.violations).toEqual([])
      })
    })
  })
}
