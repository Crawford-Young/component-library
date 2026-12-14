import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * #426: forced colours repaint a chip's background as Canvas, so at rest only its text showed and
 * a narrow chip or a #381 continuation strip with clipped text vanished. The chip root draws a 1px
 * CanvasText border there, inside its box (border-box), and none in normal colours.
 */

const FOCUS_RING = 'data-calendareventchip--focus-ring'
const NARROW_TITLES = 'data-calendareventchip--narrow-titles'
const CONTINUATION = 'data-weekcalendarview--multi-day-continuation'
const NARROW_TRIGGER = '[class*="[container-type:inline-size]"] > button'

test.use({ timezoneId: 'America/New_York', viewport: { width: 1280, height: 900 } })

async function openStory(page: Page, story: string): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(09090b)`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

interface Edge {
  readonly width: string
  readonly style: string
  readonly color: string
  readonly box: string
}

function edge(root: Locator): Promise<Edge> {
  return root.evaluate((node) => {
    const cs = getComputedStyle(node)
    const rect = node.getBoundingClientRect()
    return {
      width: cs.borderTopWidth,
      style: cs.borderTopStyle,
      color: cs.borderTopColor,
      box: `${rect.width}x${rect.height}`,
    }
  })
}

const CHIPS: readonly {
  readonly name: string
  readonly story: string
  readonly root: (page: Page) => Locator
}[] = [
  {
    name: 'a normal chip',
    story: FOCUS_RING,
    root: (page) => page.getByRole('button', { name: /^Default colour/ }).locator('xpath=..'),
  },
  {
    name: 'a narrow chip',
    story: NARROW_TITLES,
    root: (page) => page.locator(NARROW_TRIGGER).first().locator('xpath=..'),
  },
  {
    name: 'a continuation strip',
    story: CONTINUATION,
    root: (page) => page.getByRole('button', { name: /^Conference/ }).locator('xpath=..'),
  },
]

for (const { name, story, root } of CHIPS) {
  test(`${name} keeps a 1px CanvasText edge in forced colours, same box as normal colours`, async ({
    browser,
    baseURL,
  }) => {
    const forced = await browser.newContext({
      baseURL,
      forcedColors: 'active',
      timezoneId: 'America/New_York',
      viewport: { width: 1280, height: 900 },
    })
    const normal = await browser.newContext({
      baseURL,
      forcedColors: 'none',
      timezoneId: 'America/New_York',
      viewport: { width: 1280, height: 900 },
    })
    const forcedPage = await forced.newPage()
    const normalPage = await normal.newPage()
    await openStory(forcedPage, story)
    await openStory(normalPage, story)
    const inForced = await edge(root(forcedPage))
    const inNormal = await edge(root(normalPage))
    expect(inForced.width).toBe('1px')
    expect(inForced.style).toBe('solid')
    expect(inNormal.width).toBe('0px')
    expect(inForced.box).toBe(inNormal.box)
    await forced.close()
    await normal.close()
  })
}
