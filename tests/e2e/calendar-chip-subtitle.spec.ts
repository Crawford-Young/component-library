import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * A chip's subtitle is one whole line inside the chip or not drawn at all: at the default
 * `hourHeight` a 30 minute chip has no room for it, 45 minutes does. The popover always has it.
 */

test.use({ timezoneId: 'America/New_York' })

const STORY = 'data-weekcalendarview--subtitles'
const DRAWN = [
  [30, false],
  [45, true],
  [60, true],
  [90, true],
  [120, true],
] as const
const ONE_LINE_MAX_PX = 15

for (const width of [390, 1280]) {
  test(`the subtitle is a whole line or not there at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await openStory(page, STORY)
    for (const [minutes, drawn] of DRAWN) {
      const chip = page.getByRole('button', { name: new RegExp(`^Workout ${minutes} `) })
      await expect(chip).toBeAttached()
      const line = chip.getByText('exercises')
      await expect(line).toHaveCount(drawn ? 1 : 0)
      if (!drawn) continue
      const box = await line.evaluate((el) => {
        const own = el.getBoundingClientRect()
        const button = el.closest('button')!.getBoundingClientRect()
        return { height: own.height, under: own.bottom - button.bottom }
      })
      expect(box.height).toBeLessThanOrEqual(ONE_LINE_MAX_PX)
      expect(box.under).toBeLessThanOrEqual(1)
    }
  })
}

test('the popover shows a subtitle the chip has no room for', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openStory(page, STORY)
  await page.getByRole('button', { name: /^Workout 30 / }).click()
  await expect(page.getByRole('dialog', { name: 'Workout 30' })).toContainText(
    '3 exercises, 30 min',
  )
})

test('a streaked chip too narrow for both keeps its start time, not a blank line', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 })
  await openStory(page, STORY)
  const chip = page.getByRole('button', { name: /^Workout 120 / })
  const time = chip.getByText('8:00', { exact: true })
  await expect(time).toBeAttached()
  const drop = await time.evaluate((el) => {
    // The line that clips: a time wrapped under it is there but not drawn.
    const line = el.closest('.overflow-hidden')!.getBoundingClientRect()
    return Math.abs(el.getBoundingClientRect().top - line.top)
  })
  expect(drop).toBeLessThan(ONE_LINE_MAX_PX / 2)
  await expect(chip).toHaveAccessibleName(/12-day streak/)
})

test('a long unbroken link wraps in the popover', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await openStory(page, STORY)
  await page.getByRole('button', { name: /^Workout 120 / }).click()
  const popover = page.getByRole('dialog', { name: 'Workout 120' })
  await expect(popover).toContainText('https://example.com/')
  expect(await popover.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
})
