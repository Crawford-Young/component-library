import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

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
  test(`the 2- and 3-strip phone columns are axe-clean, target-size on (${theme})`, async ({
    page,
  }) => {
    await openStory(page, hex)
    await expect(page.getByRole('button', { name: SUMMARIES[0].name })).toBeVisible()
    // Each column holding a summary, with its other chips (Tuesday's Lunch).
    const results = await new AxeBuilder({ page })
      .options({ rules: { 'target-size': { enabled: true } } })
      .include('[data-chip-layer]:has([data-continuation-summary])')
      .analyze()
    expect(results.violations).toEqual([])
    expect(results.passes.map((rule) => rule.id)).toContain('target-size')
    // The two columns were the ones checked.
    await expect(page.locator('[data-chip-layer]:has([data-continuation-summary])')).toHaveCount(
      SUMMARIES.length,
    )
  })
}
