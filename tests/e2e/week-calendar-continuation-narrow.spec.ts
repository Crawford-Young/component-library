import { expect, test, type Page } from '@playwright/test'
import {
  CONTINUATION_CAP,
  STRIP_FLOOR_PX,
} from '@/components/ui/week-calendar-view/day-column-layout'
import { axeWithTargetSize, expectTargetSizeMeasured, targetSizePasses } from './target-size'

/*
 * MultiDayContinuationNarrow: three multi-day events whose middle days meet on Tue 5 May, two on
 * Wed 6, one each on Mon 4 and Thu 7. #423 gave each continuation strip an area of its own that no
 * other strip or event draws over. #465: each strip is held to 26px, so two strips' 24px target
 * circles stay clear of each other (WCAG 2.5.8), and a day whose strips can't each have that in
 * half the column draws one "N events continue" strip instead (#430), at any width. At 1280px
 * (columns about 171px) Tuesday's three and Wednesday's two stay strips; at 500px (about 60px)
 * they draw as summaries, as at a 390px phone (#441, week-calendar-continuation-phone.spec.ts).
 */

const STORY = 'data-weekcalendarview--multi-day-continuation-narrow'
const STRIP_TITLES = ['Conference', 'Retreat', 'Road trip'] as const
const DESKTOP = { width: 1280, height: 844 } as const
const NARROW = { width: 500, height: 844 } as const
/** The least column width (px) where `count` strips fit at their floor in the lane's cap. */
const stripsFitPx = (count: number): number => (count * STRIP_FLOOR_PX) / CONTINUATION_CAP
/** The x step (px) of the hit sweep across a strip. */
const SWEEP_STEP_PX = 0.25
/** The least width (px) of a strip's own area that a press reaches its button through. */
const MIN_HIT_PX = 18
/** Layout slack, px: a strip's left rounds to device px. */
const SLACK_PX = 1
const SUMMARIES = [
  { name: '3 events continue on Tuesday 5', count: 3 },
  { name: '2 events continue on Wednesday 6', count: 2 },
] as const
/** The lone strips: Road trip on Monday 4, Retreat on Thursday 7. */
const LONE_STRIPS = 2
/** Tuesday's three strips, Wednesday's two and the two lone ones. */
const DESKTOP_STRIPS = 7

const THEMES = [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
] as const

/** Marks every continuation strip's button for an axe `include`. */
const STRIP_MARK = 'data-e2e-continuation-strip'

test.use({ timezoneId: 'America/New_York' })

async function openStory(page: Page, hex = '09090b'): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

interface StripHits {
  readonly title: string
  /** The chip's left and its own area's right (the next strip's left, else its own right). */
  readonly ownLeft: number
  readonly ownRight: number
  /** Px of the own area, swept at `SWEEP_STEP_PX`, where a press reaches this strip's button. */
  readonly hitPx: number
  /** Whether a press at the middle of its own area reaches this strip's button. */
  readonly midHit: boolean
  /** The row swept. */
  readonly y: number
  readonly columnWidth: number
}

/** The Tuesday column's strips, left to right, each swept for presses that reach it. */
function sweepStrips(page: Page): Promise<StripHits[]> {
  return page.evaluate(
    ([titles, step]) => {
      const columns = [
        ...new Set(
          [...document.querySelectorAll('[data-drag-cell]')].map((cell) => cell.parentElement!),
        ),
      ]
      const strips = (column: Element): HTMLButtonElement[] =>
        [...column.querySelectorAll<HTMLButtonElement>('[data-chip-layer] button')].filter(
          (b) =>
            titles.some((t) => b.textContent!.startsWith(t)) &&
            b.textContent!.includes('continues all day'),
        )
      const column = columns.find((c) => strips(c).length === titles.length)!
      const buttons = strips(column).sort(
        (a, b) =>
          a.parentElement!.getBoundingClientRect().left -
          b.parentElement!.getBoundingClientRect().left,
      )
      // The width the view lays the strips out in: the column's chip layer, inside its border.
      const columnWidth = column.querySelector('[data-chip-layer]')!.getBoundingClientRect().width
      const boxes = buttons.map((b) => b.parentElement!.getBoundingClientRect())
      // A row in the visible middle of the strips, under the sticky header.
      const y = (Math.max(boxes[0]!.top, 0) + Math.min(boxes[0]!.bottom, window.innerHeight)) / 2
      const reaches = (button: HTMLButtonElement, x: number): boolean =>
        document.elementFromPoint(x, y)?.closest('button') === button
      return buttons.map((button, i) => {
        const ownLeft = boxes[i]!.left
        const ownRight = i + 1 < boxes.length ? boxes[i + 1]!.left : boxes[i]!.right
        let hits = 0
        for (let x = ownLeft; x < ownRight; x += step) if (reaches(button, x)) hits += 1
        return {
          title: titles.find((t) => button.textContent!.startsWith(t))!,
          ownLeft,
          ownRight,
          hitPx: hits * step,
          midHit: reaches(button, (ownLeft + ownRight) / 2),
          y,
          columnWidth,
        }
      })
    },
    [STRIP_TITLES, SWEEP_STEP_PX] as const,
  )
}

/** Marks each continuation strip's button with `STRIP_MARK`; returns how many it marked. */
function markStrips(page: Page): Promise<number> {
  return page.evaluate((mark) => {
    const buttons = [
      ...document.querySelectorAll<HTMLButtonElement>('[data-chip-layer] button'),
    ].filter((b) => b.textContent!.includes('continues all day'))
    for (const b of buttons) b.setAttribute(mark, '')
    return buttons.length
  }, STRIP_MARK)
}

test.describe('1280px', () => {
  test.use({ viewport: DESKTOP })

  test('three strips in a 171px column each take their floor and presses in their own area', async ({
    page,
  }) => {
    await openStory(page)
    const hits = await sweepStrips(page)
    expect(hits.map((h) => h.title).sort()).toEqual([...STRIP_TITLES].sort())
    const { columnWidth } = hits[0]!
    expect(columnWidth).toBeGreaterThanOrEqual(stripsFitPx(STRIP_TITLES.length))
    for (const h of hits) {
      expect(h.midHit, `${h.title}: a press mid own area reaches it (${JSON.stringify(h)})`).toBe(
        true,
      )
      expect(h.hitPx, `${h.title}: px reaching it (${JSON.stringify(h)})`).toBeGreaterThanOrEqual(
        MIN_HIT_PX,
      )
    }
    // Each strip's own area is its floor: the next strip starts 26px on.
    for (const h of hits.slice(0, -1)) {
      expect(h.ownRight - h.ownLeft, JSON.stringify(h)).toBeGreaterThanOrEqual(
        STRIP_FLOOR_PX - SLACK_PX,
      )
    }
    await expect(page.getByRole('button', { name: /events continue/ })).toHaveCount(0)
  })

  test('a press in each strip opens that strip', async ({ page }) => {
    await openStory(page)
    for (const h of await sweepStrips(page)) {
      await page.mouse.click((h.ownLeft + h.ownRight) / 2, h.y)
      await expect(page.getByRole('dialog', { name: h.title })).toContainText('Continues all day')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: h.title })).toBeHidden()
      // The close ends with focus back on this strip, handed back on a timer after the dialog
      // unmounts (#440, #452). A press before it lands keeps the next strip's dialog: the hand-back
      // skips once focus has moved on (#463), where it used to land outside and dismiss it.
      await expect(page.locator('[data-chip-layer] button:focus')).toContainText(h.title)
    }
  })

  for (const { theme, hex } of THEMES) {
    test(`every continuation strip passes axe target-size (${theme})`, async ({ page }) => {
      await openStory(page, hex)
      expect(await markStrips(page)).toBe(DESKTOP_STRIPS)
      const results = await axeWithTargetSize(page).include(`[${STRIP_MARK}]`).analyze()
      expect(results.violations).toEqual([])
      expectTargetSizeMeasured(results)
      expect(targetSizePasses(results)).toBe(DESKTOP_STRIPS)
    })
  }
})

test.describe('500px', () => {
  test.use({ viewport: NARROW })

  test('two and three middle days in a 60px column draw one summary each; a lone one stays a strip', async ({
    page,
  }) => {
    await openStory(page)
    for (const { name, count } of SUMMARIES) {
      const summary = page.getByRole('button', { name })
      await expect(summary).toBeVisible()
      // The summary's own column is too narrow for its strips at their floor.
      const columnWidth = await summary.evaluate(
        (button) => button.closest('[data-chip-layer]')!.getBoundingClientRect().width,
      )
      expect(columnWidth, name).toBeLessThan(stripsFitPx(count))
    }
    await expect(page.getByRole('button', { name: /continues all day/ })).toHaveCount(LONE_STRIPS)
  })

  for (const { theme, hex } of THEMES) {
    test(`every continuation strip and summary passes axe target-size (${theme})`, async ({
      page,
    }) => {
      await openStory(page, hex)
      for (const { name } of SUMMARIES) {
        await expect(page.getByRole('button', { name })).toBeVisible()
      }
      expect(await markStrips(page)).toBe(LONE_STRIPS)
      const results = await axeWithTargetSize(page)
        .include(`[${STRIP_MARK}]`)
        .include('[data-continuation-summary]')
        .analyze()
      expect(results.violations).toEqual([])
      expectTargetSizeMeasured(results)
      expect(targetSizePasses(results)).toBe(LONE_STRIPS + SUMMARIES.length)
    })
  }
})
