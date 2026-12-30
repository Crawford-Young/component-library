import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Slider, Switch and the resize handle are drawn thinner than a finger. On a coarse pointer each
 * answers to a taller (or wider) area; on a fine one nothing changes.
 */

/** How far (px) off the control's centre line a finger still lands on it. */
const FINGER_REACH = 11

async function withPointer(
  browser: Browser,
  baseURL: string | undefined,
  coarse: boolean,
  run: (page: Page) => Promise<void>,
): Promise<void> {
  const { defaultBrowserType: _browserType, ...phone } = devices['Pixel 7']
  const context = await browser.newContext(
    coarse ? { ...phone, baseURL, reducedMotion: 'reduce' } : { baseURL },
  )
  const page = await context.newPage()
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(coarse)
  await run(page)
  await context.close()
}

/** Whether presses above and below the element's centre line are given to it. */
function hitsAcross(el: Locator, reach: number): Promise<boolean[]> {
  return el.evaluate((node, reach) => {
    const rect = node.getBoundingClientRect()
    const x = rect.left + rect.width / 4
    const y = rect.top + rect.height / 2
    return [y - reach, y + reach].map((at) => node.contains(document.elementFromPoint(x, at)))
  }, reach)
}

const controls = [
  {
    name: 'Slider',
    id: 'inputs-slider--default',
    // The root: the label sits on the thumb.
    find: (page: Page) => page.locator('#storybook-root span[data-orientation]').first(),
  },
  {
    name: 'Switch',
    id: 'inputs-switch--checked',
    find: (page: Page) => page.getByRole('switch'),
  },
] as const

for (const { name, id, find } of controls) {
  test(`${name} takes a finger off its centre line and keeps its box`, async ({
    browser,
    baseURL,
  }) => {
    const boxes: unknown[] = []
    for (const coarse of [false, true]) {
      await withPointer(browser, baseURL, coarse, async (page) => {
        await openStory(page, id)
        const control = find(page)
        const size = await control.evaluate((node) => {
          const parts = [node, ...node.querySelectorAll('*')]
          return parts.map((part) => {
            const { width, height } = part.getBoundingClientRect()
            const { top } = part.getBoundingClientRect()
            return { width, height, top: top - node.getBoundingClientRect().top }
          })
        })
        boxes.push(size)
        if (coarse) expect(await hitsAcross(control, FINGER_REACH)).toEqual([true, true])
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow).toBe(0)
      })
    }
    expect(boxes[1], 'drawn the same under a finger').toEqual(boxes[0])
  })
}

/** Presses `offset` px beside the first separator, drags, and reads how far it moved. */
async function dragBeside(page: Page, offset: number): Promise<number> {
  await openStory(page, 'layout-resizable--horizontal')
  const handle = page.getByRole('separator')
  const before = (await handle.boundingBox())!
  const x = before.x + before.width / 2 + offset
  const y = before.y + before.height / 4
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y, { steps: 5 })
  await page.mouse.up()
  return (await handle.boundingBox())!.x - before.x
}

test('the resize handle drags from beside it under a finger only', async ({ browser, baseURL }) => {
  await withPointer(browser, baseURL, true, async (page) => {
    expect(await dragBeside(page, FINGER_REACH)).toBeGreaterThan(30)
  })
  await withPointer(browser, baseURL, false, async (page) => {
    expect(await dragBeside(page, FINGER_REACH)).toBe(0)
  })
})
