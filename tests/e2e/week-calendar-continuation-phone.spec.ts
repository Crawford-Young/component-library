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

test.use({ timezoneId: 'America/New_York', viewport: PHONE })

async function openStory(page: Page, hex: string): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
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
    // geometry, accepted there beside a whole-window event. axe can't size those chips (overflow
    // content) and files them as incomplete, so a column-wide scope passed without checking them.
    const results = await axeWithTargetSize(page).include('[data-continuation-summary]').analyze()
    expect(results.violations).toEqual([])
    expectTargetSizeMeasured(results)
    // Both summary buttons were measured: 24px of safe space each.
    expect(targetSizePasses(results)).toBe(SUMMARIES.length)
  })
}
