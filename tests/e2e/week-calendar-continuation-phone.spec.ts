import { expect, test, type Page } from '@playwright/test'
import { axeWithTargetSize, expectTargetSizeMeasured, targetSizePasses } from './target-size'

/*
 * #441: at a 390px phone (7-day columns about 43px) two or three middle-day continuation strips
 * split the lane's half-column cap into targets 6px and 4.8px wide, under WCAG 2.5.8's 24px with no
 * spacing to make up for it. There the column draws #430's one "N events continue" strip from two
 * on. MultiDayContinuationNarrow: Tuesday 5 has three middle days, Wednesday 6 two, Monday 4 and
 * Thursday 7 one each, which stay strips.
 */

const STORY = 'data-weekcalendarview--multi-day-continuation-narrow'
/** Five middle days on Tuesday 5 and two on Wednesday 6, beside a whole-window Hackathon (#464). */
const MANY = 'data-weekcalendarview--multi-day-continuation-many'
const PHONE = { width: 390, height: 844 } as const
const SUMMARIES = [
  { name: '3 events continue on Tuesday 5' },
  { name: '2 events continue on Wednesday 6' },
] as const
const LONE_STRIPS = ['Road trip', 'Retreat'] as const

const THEMES = [
  { theme: 'dark', hex: '09090b' },
  { theme: 'light', hex: 'ffffff' },
] as const

/** WCAG 2.5.8's least target, and its circle's radius. */
const TARGET_PX = 24
const TARGET_RADIUS_PX = TARGET_PX / 2
/**
 * The accepted #464 shortfall, beside a summary or a lone strip: axe's safe clickable diameter
 * (19px for Wednesday's summary in `MANY`, beside the whole-window Hackathon) and how far one
 * target's 24px circle reaches into the other (0.25px), as measured at 0.50.20.
 */
const MIN_SAFE_PX = 19
const MAX_OVERLAP_PX = 0.25
/** axe's own rounding margin on these measures. */
const ROUNDING_PX = 0.05
/** Each story's chips beside a summary or lone strip, at 390px. */
const BESIDE = [
  // Monday's Retreat and Conference by Road trip; Tuesday's Lunch; Wednesday's Road trip end;
  // Thursday's Conference end by Retreat.
  { story: STORY, pairs: 5 },
  // Monday's Hackathon by Road trip; Tuesday's Lunch; Wednesday's Hackathon and Festival.
  { story: MANY, pairs: 4 },
] as const

test.use({ timezoneId: 'America/New_York', viewport: PHONE })

async function openStory(page: Page, hex: string, story: string = STORY): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

interface BesidePair {
  /** The summary's or lone strip's accessible text, and the chip's. */
  readonly lane: string
  readonly chip: string
  /** axe's safe clickable diameter (px) between the two, the smaller from either's centre. */
  readonly safe: number
  /** How far (px) either one's 24px circle reaches into the other's box. */
  readonly overlap: number
}

/**
 * Every chip in a day column beside that column's summary or lone strip, paired with it and
 * measured as axe's `target-offset` does: from a target's centre, the distance to the other's box,
 * or, the other being under 24px, to its centre less 12px.
 */
function besidePairs(page: Page): Promise<BesidePair[]> {
  return page.evaluate((radius) => {
    const columns = [
      ...new Set([...document.querySelectorAll('[data-drag-cell]')].map((c) => c.parentElement!)),
    ]
    const centre = (r: DOMRect): { x: number; y: number } => ({
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
    })
    const toBox = (p: { x: number; y: number }, r: DOMRect): number =>
      Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom))
    const offset = (from: DOMRect, to: DOMRect): number => {
      const d = toBox(centre(from), to)
      if (to.width >= 2 * radius && to.height >= 2 * radius) return d
      const c = Math.hypot(centre(to).x - centre(from).x, centre(to).y - centre(from).y)
      return Math.max(0, Math.min(d, c - radius))
    }
    return columns.flatMap((column) => {
      const buttons = [...column.querySelectorAll<HTMLButtonElement>('[data-chip-layer] button')]
        .map((button) => ({ button, box: button.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0 && box.height > 0)
      const isLane = (b: HTMLButtonElement): boolean =>
        b.closest('[data-continuation-summary]') !== null ||
        b.textContent!.includes('continues all day')
      const lanes = buttons.filter(({ button }) => isLane(button))
      const chips = buttons.filter(({ button }) => !isLane(button))
      return lanes.flatMap((lane) =>
        chips.map((chip) => ({
          lane: lane.button.textContent!,
          chip: chip.button.textContent!,
          safe: 2 * Math.min(offset(chip.box, lane.box), offset(lane.box, chip.box)),
          overlap: Math.max(
            radius - toBox(centre(chip.box), lane.box),
            radius - toBox(centre(lane.box), chip.box),
            0,
          ),
        })),
      )
    })
  }, TARGET_RADIUS_PX)
}

test('two and three middle days draw one summary strip each; a lone one stays a strip', async ({
  page,
}) => {
  await openStory(page, '09090b')
  for (const { name } of SUMMARIES) {
    await expect(page.getByRole('button', { name })).toBeVisible()
  }
  const strips = page.getByRole('button', { name: /continues all day/ })
  await expect(strips).toHaveCount(LONE_STRIPS.length)
  for (const title of LONE_STRIPS) {
    await expect(strips.filter({ hasText: new RegExp(`^${title}`) })).toHaveCount(1)
  }
})

for (const { theme, hex } of THEMES) {
  test(`the 2- and 3-event phone summaries pass axe target-size (${theme})`, async ({ page }) => {
    await openStory(page, hex)
    for (const { name } of SUMMARIES) {
      await expect(page.getByRole('button', { name })).toBeVisible()
    }
    // The summaries only. The 15.5px chips beside them (Tuesday's Lunch, Wednesday's Road trip end
    // piece) sit 4px off a 19.5px summary: each chip's 24px circle reaches 0.25px into it, and
    // the summary's circle meets theirs. A 43px column can't hold two 24px targets: the #464
    // geometry, accepted beside any chip the same day. axe can't size those chips (overflow
    // content) and files them as incomplete, so a column-wide scope passed without checking them;
    // the test below measures them instead.
    const results = await axeWithTargetSize(page).include('[data-continuation-summary]').analyze()
    expect(results.violations).toEqual([])
    expectTargetSizeMeasured(results)
    // Both summary buttons were measured: 24px of safe space each.
    expect(targetSizePasses(results)).toBe(SUMMARIES.length)
  })
}

for (const { story, pairs } of BESIDE) {
  test(`chips beside a summary or lone strip stay within the #464 shortfall (${story})`, async ({
    page,
  }) => {
    // axe can't size these chips (overflow content), so the geometry is read here (#471).
    await openStory(page, '09090b', story)
    await expect(page.locator('[data-continuation-summary]').first()).toBeVisible()
    const measured = await besidePairs(page)
    expect(measured).toHaveLength(pairs)
    for (const pair of measured) {
      const label = JSON.stringify(pair)
      expect(pair.safe, label).toBeGreaterThanOrEqual(MIN_SAFE_PX - ROUNDING_PX)
      expect(pair.overlap, label).toBeLessThanOrEqual(MAX_OVERLAP_PX + ROUNDING_PX)
    }
  })
}
