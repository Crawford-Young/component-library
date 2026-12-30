import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Overlays fade, zoom and slide in and out. `motion-safe:animate-in` resets the enter variables,
 * and a rule behind a media query sorts after one without, so a fade class that lacks the
 * `motion-safe:` prefix is reset to nothing: the animation runs, and nothing moves.
 */

interface Overlay {
  readonly story: string
  readonly content: string
  readonly open: (page: Page) => Promise<void>
}

/** What an overlay looks like at the far end of its animation: where it enters from or exits to. */
interface Edge {
  readonly opacity: string
  readonly transform: string
}

// The suite runs with reduced motion, where overlays do not animate.
test.use({ contextOptions: { reducedMotion: 'no-preference' } })

const NO_TRANSFORM = ['none', 'matrix(1, 0, 0, 1, 0, 0)']

const click =
  (selector: string) =>
  (page: Page): Promise<void> =>
    page.locator(`#storybook-root ${selector}`).first().click()
const hover =
  (selector: string) =>
  (page: Page): Promise<void> =>
    page.locator(`#storybook-root ${selector}`).first().hover()

const OVERLAYS: readonly Overlay[] = [
  { story: 'overlays-dialog--default', content: '[role=dialog]', open: click('button') },
  { story: 'overlays-alertdialog--default', content: '[role=alertdialog]', open: click('button') },
  { story: 'overlays-popover--default', content: '[role=dialog]', open: click('button') },
  { story: 'menus-dropdownmenu--default', content: '[role=menu]', open: click('button') },
  { story: 'inputs-select--default', content: '[role=listbox]', open: click('[role=combobox]') },
]

/** Restarts the overlay's animation in `state` and reads its first (enter) or last (exit) frame. */
function edge(page: Page, selector: string, state: 'open' | 'closed'): Promise<Edge> {
  return page
    .locator(selector)
    .first()
    .evaluate((el: HTMLElement, state): Edge => {
      const was = el.getAttribute('data-state')
      el.setAttribute('data-state', state)
      el.style.animation = 'none'
      void el.offsetWidth
      el.style.animation = ''
      const [animation] = el.getAnimations()
      if (animation === undefined) throw new Error(`No animation in state ${state}`)
      animation.pause()
      const end = Number(animation.effect?.getComputedTiming().endTime)
      animation.currentTime = state === 'open' ? 0 : end - 0.01
      const { opacity, transform } = getComputedStyle(el)
      if (was !== null) el.setAttribute('data-state', was)
      return { opacity, transform }
    }, state)
}

for (const { story, content, open } of OVERLAYS) {
  test(`${story} fades and zooms in and out`, async ({ page }) => {
    await openStory(page, story)
    await open(page)
    await expect(page.locator(content).first()).toBeVisible()

    for (const state of ['open', 'closed'] as const) {
      const { opacity, transform } = await edge(page, content, state)
      expect(Number(opacity), `${state} opacity`).toBeLessThan(0.01)
      expect(NO_TRANSFORM, `${state} transform`).not.toContain(transform)
    }
  })
}

test('a sheet slides in and out', async ({ page }) => {
  await openStory(page, 'overlays-sheet--default')
  await click('button')(page)
  await expect(page.getByRole('dialog')).toBeVisible()

  for (const state of ['open', 'closed'] as const) {
    const { transform } = await edge(page, '[role=dialog]', state)
    expect(NO_TRANSFORM, `${state} transform`).not.toContain(transform)
  }
})

for (const [story, trigger, content] of [
  ['overlays-tooltip--default', 'button', '[data-side]'],
  ['overlays-hovercard--default', ':is(a, button)', '[data-side]'],
] as const) {
  test(`${story} fades and zooms in`, async ({ page }) => {
    await openStory(page, story)
    await hover(trigger)(page)
    await expect(page.locator(content).first()).toBeVisible()

    const { opacity, transform } = await edge(page, content, 'open')
    expect(Number(opacity)).toBeLessThan(0.01)
    expect(NO_TRANSFORM).not.toContain(transform)
  })
}
