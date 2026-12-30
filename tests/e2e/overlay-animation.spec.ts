import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Overlays fade, zoom and slide in and out. `motion-safe:animate-in` resets the enter variables,
 * and a rule behind a media query sorts after one without, so a fade or slide class
 * with fewer variants than its `animate-in` is reset to nothing: the animation runs, and nothing
 * moves.
 */

interface Overlay {
  readonly story: string
  readonly content: string
  readonly open: (page: Page) => Promise<void>
  /** How far it slides in, in px. */
  readonly slide: number
}

/** What an overlay looks like at the far end of its animation: where it enters from or exits to. */
interface Edge {
  readonly opacity: number
  readonly scale: number
  readonly x: number
  readonly y: number
}

// The suite runs with reduced motion, where overlays do not animate.
test.use({ contextOptions: { reducedMotion: 'no-preference' } })

const ZOOM = 0.95
const MENU_SLIDE = 8
const NAV_SLIDE = 208

const click =
  (selector: string) =>
  (page: Page): Promise<void> =>
    page.locator(`#storybook-root ${selector}`).first().click()
const hover =
  (selector: string) =>
  (page: Page): Promise<void> =>
    page.locator(`#storybook-root ${selector}`).first().hover()

const OVERLAYS: readonly Overlay[] = [
  { story: 'overlays-dialog--default', content: '[role=dialog]', open: click('button'), slide: 0 },
  {
    story: 'overlays-alertdialog--default',
    content: '[role=alertdialog]',
    open: click('button'),
    slide: MENU_SLIDE,
  },
  {
    story: 'overlays-popover--default',
    content: '[role=dialog]',
    open: click('button'),
    slide: MENU_SLIDE,
  },
  {
    story: 'menus-dropdownmenu--default',
    content: '[role=menu]',
    open: click('button'),
    slide: MENU_SLIDE,
  },
  {
    story: 'inputs-select--default',
    content: '[role=listbox]',
    open: click('[role=combobox]'),
    slide: MENU_SLIDE,
  },
]

/** Restarts the overlay's animation in `state` and reads its first (enter) or last (exit) frame. */
function edge(
  page: Page,
  selector: string,
  state: string,
  { attribute = 'data-state', exit = false } = {},
): Promise<Edge> {
  return page
    .locator(selector)
    .first()
    .evaluate(
      (el: HTMLElement, { attribute, exit, state }): Edge => {
        const was = el.getAttribute(attribute)
        el.setAttribute(attribute, state)
        el.style.animation = 'none'
        void el.offsetWidth
        el.style.animation = ''
        const [animation] = el.getAnimations()
        if (animation === undefined) throw new Error(`No animation in state ${state}`)
        animation.pause()
        const end = Number(animation.effect?.getComputedTiming().endTime)
        animation.currentTime = exit ? end - 0.001 : 0
        const style = getComputedStyle(el)
        const matrix = new DOMMatrix(style.transform)
        const frame = {
          opacity: Number(style.opacity),
          scale: matrix.a,
          x: matrix.e,
          y: matrix.f,
        }
        if (was === null) el.removeAttribute(attribute)
        else el.setAttribute(attribute, was)
        return frame
      },
      { attribute, exit, state },
    )
}

for (const { story, content, open, slide } of OVERLAYS) {
  test(`${story} fades, zooms and slides`, async ({ page }) => {
    await openStory(page, story)
    await open(page)
    await expect(page.locator(content).first()).toBeVisible()

    const enter = await edge(page, content, 'open')
    expect(enter.opacity, 'enter opacity').toBeCloseTo(0, 1)
    expect(enter.scale, 'enter scale').toBeCloseTo(ZOOM, 2)
    expect(Math.hypot(enter.x, enter.y), 'enter slide').toBeCloseTo(slide, 1)

    const exit = await edge(page, content, 'closed', { exit: true })
    expect(exit.opacity, 'exit opacity').toBeCloseTo(0, 1)
    expect(exit.scale, 'exit scale').toBeCloseTo(ZOOM, 2)
  })
}

test('a sheet slides its whole width in and out', async ({ page }) => {
  await openStory(page, 'overlays-sheet--default')
  await click('button')(page)
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  const width = await sheet.evaluate((el: HTMLElement) => el.offsetWidth)

  const enter = await edge(page, '[role=dialog]', 'open')
  expect(Math.abs(enter.x), 'enter').toBeCloseTo(width, 0)
  const exit = await edge(page, '[role=dialog]', 'closed', { exit: true })
  expect(Math.abs(exit.x), 'exit').toBeCloseTo(width, 0)
})

for (const [story, trigger, content, slide] of [
  ['overlays-tooltip--default', 'button', '[data-side]', MENU_SLIDE / 2],
  ['overlays-hovercard--default', ':is(a, button)', '[data-side]', MENU_SLIDE],
] as const) {
  test(`${story} fades, zooms and slides in`, async ({ page }) => {
    await openStory(page, story)
    await hover(trigger)(page)
    await expect(page.locator(content).first()).toBeVisible()

    const { opacity, scale, x, y } = await edge(page, content, 'open')
    expect(opacity).toBeCloseTo(0, 1)
    expect(scale).toBeCloseTo(ZOOM, 2)
    expect(Math.hypot(x, y)).toBeCloseTo(slide, 1)
  })
}

test('navigation menu content slides sideways when switching items', async ({ page }) => {
  await openStory(page, 'navigation-navigationmenu--default')
  await click('button')(page)
  const content = '[id*=content][aria-labelledby*=trigger]'
  await expect(page.locator(content).first()).toBeVisible()

  for (const [motion, x] of [
    ['from-end', NAV_SLIDE],
    ['from-start', -NAV_SLIDE],
    ['to-end', NAV_SLIDE],
    ['to-start', -NAV_SLIDE],
  ] as const) {
    const frame = await edge(page, content, motion, {
      attribute: 'data-motion',
      exit: motion.startsWith('to'),
    })
    expect(frame.opacity, motion).toBeCloseTo(0, 1)
    expect(frame.x, motion).toBeCloseTo(x, 0)
  }
})
