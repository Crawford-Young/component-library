import { expect, test } from '@playwright/test'
import { AA_NON_TEXT, contrast } from './contrast'
import { paintOf } from './paint'
import { openStory } from './story'

// WCAG 1.4.11: the filled part is what shows the value, so it must stand out from its track.
for (const { theme, background } of [
  { theme: 'dark', background: '09090b' },
  { theme: 'light', background: 'ffffff' },
]) {
  test(`both tones clear 3:1 against the track (${theme})`, async ({ page }) => {
    await openStory(page, 'feedback-progress--tones', { background })
    const bars = page.getByRole('progressbar')
    await expect(bars).toHaveCount(2)
    const fills = []
    for (const bar of await bars.all()) {
      const track = await paintOf(bar)
      const filled = await paintOf(bar.locator('[data-radix-progress-indicator]'))
      expect(contrast(filled.fill, track.fill)).toBeGreaterThanOrEqual(AA_NON_TEXT)
      fills.push(filled.fill)
    }
    expect(fills[0]).not.toEqual(fills[1])
  })
}
