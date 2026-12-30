import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * Forced colours replace author backgrounds with Canvas, which left DayTimeline's track, bars,
 * marks and legend swatches invisible.
 */

test.use({ forcedColors: 'active' })

for (const [theme, background] of [
  ['dark', '09090b'],
  ['light', 'ffffff'],
] as const) {
  test(`DayTimeline track, bars, marks and legend stay visible (${theme})`, async ({ page }) => {
    await openStory(page, 'display-daytimeline--default', { background })
    const seen = await page.getByRole('img').evaluate((chart) => {
      const canvas = getComputedStyle(document.body).backgroundColor
      const fill = (el: Element): string => getComputedStyle(el).backgroundColor
      const outlined = (el: Element): boolean => {
        const { outlineStyle, outlineColor } = getComputedStyle(el)
        return outlineStyle === 'solid' && outlineColor !== canvas
      }
      const spans = [...chart.querySelectorAll('[data-span]')]
      const marks = [...chart.querySelectorAll('[data-mark-line]')]
      const track = spans[0].parentElement!
      return {
        track: outlined(track),
        bars: spans.every((s) => outlined(s) && fill(s) !== canvas),
        kinds: new Set(spans.map(fill)).size,
        expectedKinds: new Set(spans.map((s) => s.getAttribute('data-kind'))).size,
        marks: marks.length > 0 && marks.every((m) => fill(m) !== canvas),
      }
    })
    expect(seen).toEqual({
      track: true,
      bars: true,
      kinds: seen.expectedKinds,
      expectedKinds: seen.expectedKinds,
      marks: true,
    })
    expect(seen.expectedKinds).toBeGreaterThan(1)

    // The legend is the bars' colour key: each swatch keeps its own colour and an edge.
    const swatches = await page.getByRole('list', { name: 'Legend' }).evaluate((list) => {
      const canvas = getComputedStyle(document.body).backgroundColor
      return [...list.querySelectorAll('[aria-hidden="true"]')].map((swatch) => {
        const { backgroundColor, outlineStyle, outlineColor } = getComputedStyle(swatch)
        return {
          fill: backgroundColor,
          visible: backgroundColor !== canvas,
          outlined: outlineStyle === 'solid' && outlineColor !== canvas,
        }
      })
    })
    expect(swatches.every((s) => s.visible && s.outlined)).toBe(true)
    expect(new Set(swatches.map((s) => s.fill)).size).toBe(swatches.length)
    expect(swatches.length).toBeGreaterThan(1)
  })
}
