import { expect, test } from '@playwright/test'
import { openStory } from './story'

// A table ignores sr-only's 1px width, so the hidden data table made phones scroll sideways.
const PHONE = { width: 390, height: 844 }
const STORIES = [
  'display-trendchart--default',
  'display-trendchart--with-background-bars',
  'display-trendchart--with-references-and-background',
  'display-stackedbarchart--default',
  'display-stackedbarchart--missing-values',
] as const

test.use({ viewport: PHONE })

for (const story of STORIES) {
  test(`${story} does not scroll sideways at ${PHONE.width}px`, async ({ page }) => {
    await openStory(page, story)
    await expect(page.getByRole('table')).toBeAttached()

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width)
  })
}

// The stock StackedBarChart stories are narrow enough to fit either way: give one long names.
test(`StackedBarChart with long series names does not scroll sideways at ${PHONE.width}px`, async ({
  page,
}) => {
  const id = 'display-stackedbarchart--default'
  const name = 'Infrastructure and tooling subscriptions'
  await openStory(page, id)
  await page.evaluate(
    ({ id, name }) => {
      const { __STORYBOOK_ADDONS_CHANNEL__: channel } = window as unknown as {
        readonly __STORYBOOK_ADDONS_CHANNEL__: { emit: (event: string, payload: object) => void }
      }
      const series = ['demo', 'strate', 'other'].map((key) => ({ key, label: `${name} (${key})` }))
      channel.emit('updateStoryArgs', { storyId: id, updatedArgs: { series } })
    },
    { id, name },
  )
  await expect(page.getByRole('columnheader', { name: `${name} (demo)` })).toBeAttached()

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width)
})
