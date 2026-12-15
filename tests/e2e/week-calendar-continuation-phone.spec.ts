import { expect, test, type Page } from '@playwright/test'
import { axeWithTargetSize, expectTargetSizeMeasured, targetSizePasses } from './target-size'
import { openStory } from './story'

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

/*
 * #475: a later-starting chip drawn over an earlier one in the same column (#268's overlay layout).
 * In a 43px column the overlay's 24px circle sits 12px inside the chip beneath it: no safe space.
 * Accepted by the owner 2026-12-15 as a phone-width deviation (README), with no layout change. These
 * are the only chip pairs under 24px of safe space, as measured at 0.50.20, so another miss or a
 * vanished one fails.
 */
const OVERLAID = [
  // Monday: Conference over Retreat.
  { story: STORY, pairs: [['Retreat', 'Conference']] },
  // Wednesday: Festival over Hackathon.
  { story: MANY, pairs: [['Hackathon', 'Festival']] },
] as const
/** The overlaid pairs' measures: no safe space, and the overlay's circle wholly inside the chip. */
const OVERLAID_SAFE_PX = 0
const OVERLAID_OVERLAP_PX = TARGET_RADIUS_PX

/*
 * #475's standing rule: a phone-width miss the narrow column causes is recorded (README) and pinned
 * without asking. Across neighbouring day columns, a narrow chip at its column's right edge sits
 * under 24px of safe space from the summary or lone strip at the next column's left. These are the
 * only such pairs, each with its safe space and how far (px) either's 24px circle reaches into the
 * other, as measured 2026-12-15, so another miss, a vanished one or a narrower one fails.
 */
const ACROSS = [
  // Monday's Conference (11.9px wide) beside Tuesday's summary.
  {
    story: STORY,
    pairs: [{ first: 'Conference', second: '3 events continue', safe: 21.94, overlap: 1.03 }],
  },
  // Wednesday's Hackathon beside Thursday's lone strip.
  {
    story: MANY,
    pairs: [{ first: 'Hackathon', second: 'Retreat, continues all day', safe: 21, overlap: 0 }],
  },
] as const

test.use({ timezoneId: 'America/New_York', viewport: PHONE })

async function showStory(page: Page, hex: string, story: string = STORY): Promise<void> {
  await openStory(page, story, { background: hex })
}

interface TargetPair {
  /** The first target's accessible text (the summary or lone strip, beside a chip), and the second's. */
  readonly first: string
  readonly second: string
  /** axe's safe clickable diameter (px) between the two, the smaller from either's centre. */
  readonly safe: number
  /** How far (px) either one's 24px circle reaches into the other's box. */
  readonly overlap: number
}

/**
 * Target pairs, measured as axe's `target-offset` does: from a target's centre, the distance to the
 * other's box, or, the other being under 24px, to its centre less 12px. `beside`: each chip with
 * its day column's summary or lone strip. `chips`: each two chips in one day column, earlier in the
 * DOM first. `across`: each target (chip, strip or summary) with each in the next day column, the
 * earlier day's first.
 */
function targetPairs(page: Page, kind: 'beside' | 'chips' | 'across'): Promise<TargetPair[]> {
  return page.evaluate(
    ({ radius, kind }) => {
      const columns = [
        ...new Set([...document.querySelectorAll('[data-drag-cell]')].map((c) => c.parentElement!)),
      ]
      const centre = (r: DOMRect): { x: number; y: number } => ({
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
      })
      const toBox = (p: { x: number; y: number }, r: DOMRect): number =>
        Math.hypot(
          Math.max(r.left - p.x, 0, p.x - r.right),
          Math.max(r.top - p.y, 0, p.y - r.bottom),
        )
      const offset = (from: DOMRect, to: DOMRect): number => {
        const d = toBox(centre(from), to)
        if (to.width >= 2 * radius && to.height >= 2 * radius) return d
        const c = Math.hypot(centre(to).x - centre(from).x, centre(to).y - centre(from).y)
        return Math.max(0, Math.min(d, c - radius))
      }
      const targets = columns.map((column) =>
        [...column.querySelectorAll<HTMLButtonElement>('[data-chip-layer] button')]
          .map((button) => ({ button, box: button.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0 && box.height > 0),
      )
      const isLane = (b: HTMLButtonElement): boolean =>
        b.closest('[data-continuation-summary]') !== null ||
        b.textContent!.includes('continues all day')
      return targets.flatMap((buttons, column) => {
        const lanes = buttons.filter(({ button }) => isLane(button))
        const chips = buttons.filter(({ button }) => !isLane(button))
        const pairs =
          kind === 'beside'
            ? lanes.flatMap((lane) => chips.map((chip) => [lane, chip] as const))
            : kind === 'chips'
              ? chips.flatMap((a, i) => chips.slice(i + 1).map((b) => [a, b] as const))
              : buttons.flatMap((a) => (targets[column + 1] ?? []).map((b) => [a, b] as const))
        return pairs.map(([a, b]) => ({
          first: a.button.textContent!,
          second: b.button.textContent!,
          safe: 2 * Math.min(offset(a.box, b.box), offset(b.box, a.box)),
          overlap: Math.max(
            radius - toBox(centre(a.box), b.box),
            radius - toBox(centre(b.box), a.box),
            0,
          ),
        }))
      })
    },
    { radius: TARGET_RADIUS_PX, kind },
  )
}

test('two and three middle days draw one summary strip each; a lone one stays a strip', async ({
  page,
}) => {
  await showStory(page, '09090b')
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
    await showStory(page, hex)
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
    await showStory(page, '09090b', story)
    await expect(page.locator('[data-continuation-summary]').first()).toBeVisible()
    const measured = await targetPairs(page, 'beside')
    expect(measured).toHaveLength(pairs)
    for (const pair of measured) {
      const label = JSON.stringify(pair)
      expect(pair.safe, label).toBeGreaterThanOrEqual(MIN_SAFE_PX - ROUNDING_PX)
      expect(pair.overlap, label).toBeLessThanOrEqual(MAX_OVERLAP_PX + ROUNDING_PX)
    }
  })
}

for (const { story, pairs } of OVERLAID) {
  test(`overlaid chips are the accepted #475 phone-width misses, and the only ones (${story})`, async ({
    page,
  }) => {
    await showStory(page, '09090b', story)
    await expect(page.locator('[data-continuation-summary]').first()).toBeVisible()
    const misses = (await targetPairs(page, 'chips')).filter(
      ({ safe }) => safe < TARGET_PX - ROUNDING_PX,
    )
    expect(misses.map(({ first, second }) => [first, second])).toEqual(
      pairs.map((titles) => titles.map((title) => expect.stringMatching(new RegExp(`^${title}`)))),
    )
    for (const pair of misses) {
      const label = JSON.stringify(pair)
      expect(pair.safe, label).toBeCloseTo(OVERLAID_SAFE_PX, 1)
      expect(pair.overlap, label).toBeCloseTo(OVERLAID_OVERLAP_PX, 1)
    }
  })
}

for (const { story, pairs } of ACROSS) {
  test(`targets across neighbouring columns miss 24px only in the recorded #475 pairs (${story})`, async ({
    page,
  }) => {
    await showStory(page, '09090b', story)
    await expect(page.locator('[data-continuation-summary]').first()).toBeVisible()
    const misses = (await targetPairs(page, 'across')).filter(
      ({ safe }) => safe < TARGET_PX - ROUNDING_PX,
    )
    expect(misses.map(({ first, second }) => [first, second])).toEqual(
      pairs.map(({ first, second }) => [
        expect.stringMatching(new RegExp(`^${first}`)),
        expect.stringMatching(new RegExp(`^${second}`)),
      ]),
    )
    misses.forEach((pair, i) => {
      const label = JSON.stringify(pair)
      expect(pair.safe, label).toBeCloseTo(pairs[i]!.safe, 1)
      expect(pair.overlap, label).toBeCloseTo(pairs[i]!.overlap, 1)
    })
  })
}
