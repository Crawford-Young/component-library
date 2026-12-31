import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Forced colours repaint author backgrounds to Canvas, so anything drawn as a fill alone (bars,
 * dots, legend swatches) vanishes unless it keeps its colour or takes a system one.
 */

test.use({ forcedColors: 'active' })

interface Mark {
  /** The fill differs from the canvas behind it. */
  readonly filled: boolean
  /** A visible outline round it, or round the track it sits in. */
  readonly edged: boolean
}

function marks(page: Page, selector: string): Promise<Mark[]> {
  return page.locator(selector).evaluateAll((nodes) => {
    const canvas = getComputedStyle(document.body).backgroundColor
    return nodes.map((node) => {
      const { backgroundColor, outlineStyle } = getComputedStyle(node)
      return {
        filled: backgroundColor !== canvas && backgroundColor !== 'rgba(0, 0, 0, 0)',
        edged: outlineStyle === 'solid',
      }
    })
  })
}

async function show(page: Page, id: string): Promise<void> {
  await openStory(page, id, { background: '09090b' })
}

for (const [name, id] of [
  ['XpBar', 'gamification-xpbar--half-full'],
  ['ContextGauge', 'feedback-contextgauge--default'],
] as const) {
  test(`${name} shows its track and fill`, async ({ page }) => {
    await show(page, id)
    const read = await page.locator('#storybook-root').evaluate((node) => {
      const track = [...node.querySelectorAll('*')].find(
        (el) => getComputedStyle(el).outlineStyle === 'solid',
      )
      const fill = track?.firstElementChild
      return {
        track: track !== undefined,
        fill: fill ? getComputedStyle(fill).backgroundColor : null,
        canvas: getComputedStyle(document.body).backgroundColor,
      }
    })
    expect(read.track).toBe(true)
    expect(read.fill).not.toBeNull()
    expect(read.fill).not.toBe(read.canvas)
  })
}

test('Sparkbars bars are filled', async ({ page }) => {
  await show(page, 'display-sparkbars--default')
  const bars = await marks(page, '#storybook-root [role="img"] > *')
  expect(bars.length).toBeGreaterThan(0)
  expect(bars.every((bar) => bar.filled)).toBe(true)
})

test('InlineStackedBar segments keep their series colours', async ({ page }) => {
  await show(page, 'display-inlinestackedbar--default')
  const segments = page.locator('#storybook-root [role="img"] [class*="bg-chart-"]')
  const colours = await segments.evaluateAll((nodes) =>
    nodes.map((node) => getComputedStyle(node).backgroundColor),
  )
  expect(colours.length).toBeGreaterThan(1)
  expect(new Set(colours).size).toBeGreaterThan(1)
})

test('StatusDot keeps its colour with an edge', async ({ page }) => {
  await show(page, 'display-statusdot--working')
  expect(await marks(page, '#storybook-root [class*="rounded-full"]')).toContainEqual({
    filled: true,
    edged: true,
  })
})

test('chart legend swatches keep their colours', async ({ page }) => {
  await show(page, 'display-stackedbarchart--default')
  const swatches = await marks(page, '#storybook-root li [class*="bg-chart-"]')
  expect(swatches.length).toBeGreaterThan(1)
  expect(swatches.every((swatch) => swatch.filled && swatch.edged)).toBe(true)
})

test('a stepper at its limit is still greyed', async ({ page }) => {
  await show(page, 'inputs-numberinput--with-bounds')
  const increment = page.getByRole('button', { name: 'Increment' })
  const decrement = page.getByRole('button', { name: 'Decrement' })
  const colour = (el: typeof increment): Promise<string> =>
    el.evaluate((node) => getComputedStyle(node).color)
  const atRest = await colour(increment)
  while ((await decrement.getAttribute('aria-disabled')) !== 'true') await decrement.click()
  expect(await colour(decrement)).not.toBe(atRest)
})
