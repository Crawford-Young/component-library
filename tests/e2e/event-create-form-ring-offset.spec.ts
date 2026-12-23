import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * The create form's swatch rings sit off the swatch by a 1px gap. With no offset colour the gap
 * took Tailwind's default, white, in dark theme too; it takes the page background's token.
 */

const STORY = 'data-weekcalendarview--create-event-popover'

for (const [theme, hex] of [
  ['dark', '09090b'],
  ['light', 'ffffff'],
] as const) {
  test(`a swatch's ring gap is the background colour, selected and focused (${theme})`, async ({
    page,
  }) => {
    await openStory(page, STORY, { background: hex })
    const swatch = page.getByRole('button', { name: 'Color: teal' })
    await swatch.click()
    await expect(swatch).toHaveAttribute('aria-pressed', 'true')
    const [gap, background] = await swatch.evaluate((el) => {
      const probe = document.createElement('div')
      probe.style.backgroundColor = 'rgb(var(--background))'
      el.parentElement!.append(probe)
      const colour = getComputedStyle(probe).backgroundColor
      probe.remove()
      // `ring-offset-1` is the shadow with a 1px spread: "<colour> 0px 0px 0px 1px".
      const gapShadow = /(rgba?\([^)]*\)) 0px 0px 0px 1px/.exec(getComputedStyle(el).boxShadow)
      return [gapShadow?.[1], colour]
    })
    expect(gap).toBe(background)
  })
}
