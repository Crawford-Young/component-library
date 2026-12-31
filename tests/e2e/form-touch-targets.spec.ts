import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Switch and the resize handle are drawn thinner than a finger. On a coarse pointer each answers to
 * a taller (or wider) area; on a fine one nothing changes.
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

/** Sets a copy of the control beside a label three ways and reads where each part lands. */
function besideLabel(el: Locator): Promise<Record<string, number[]>> {
  return el.evaluate((node) => {
    const layouts = {
      inline: '<div><span>Label</span> <i></i></div>',
      baselineRow: '<div style="display:flex;align-items:baseline"><span>Label</span><i></i></div>',
      table:
        '<table><tr style="vertical-align:baseline"><td>Label</td><td><i></i></td></tr></table>',
    }
    return Object.fromEntries(
      Object.entries(layouts).map(([name, html]) => {
        const host = document.body.appendChild(document.createElement('div'))
        host.style.width = '300px'
        host.innerHTML = html
        const copy = node.cloneNode(true) as HTMLElement
        copy.style.width ||= node.tagName === 'BUTTON' ? '' : '100px'
        host.querySelector('i')!.replaceWith(copy)
        const top = host.getBoundingClientRect().top
        const label = host.querySelector('span, td')!.getBoundingClientRect()
        const box = copy.getBoundingClientRect()
        const at = [host.offsetHeight, label.top - top, box.top - top, box.width, box.height]
        host.remove()
        return [name, at]
      }),
    )
  })
}

for (const { name, id, find } of controls) {
  test(`${name} leaves the text baseline where it was under a finger`, async ({
    browser,
    baseURL,
  }) => {
    const layouts: unknown[] = []
    for (const coarse of [false, true]) {
      await withPointer(browser, baseURL, coarse, async (page) => {
        await openStory(page, id)
        layouts.push(await besideLabel(find(page)))
      })
    }
    expect(layouts[1]).toEqual(layouts[0])
  })
}

for (const checked of [false, true]) {
  test(`Switch reaches as far past both sides when checked is ${checked}`, async ({
    browser,
    baseURL,
  }) => {
    await withPointer(browser, baseURL, true, async (page) => {
      await openStory(page, 'inputs-switch--checked')
      const control = page.getByRole('switch')
      if (!checked) await control.click()
      await expect(control).toHaveAttribute('aria-checked', String(checked))
      const hits = await control.evaluate((node) => {
        const { left, right, top, height } = node.getBoundingClientRect()
        const at = [left - 6, left - 9, right + 5, right + 9]
        return at.map((x) => node.contains(document.elementFromPoint(x, top + height / 2)))
      })
      expect(hits).toEqual([true, false, true, false])
    })
  })
}

/** Puts a button `gap` px from a copy of the control and counts the button's own px it loses. */
function lostByNeighbour(
  el: Locator,
  side: 'above' | 'below' | 'before' | 'after',
  gap: number,
): Promise<number> {
  return el.evaluate(
    (node, { side, gap }) => {
      const stacked = side === 'above' || side === 'below'
      const host = document.body.appendChild(document.createElement('div'))
      host.style.cssText = `position:fixed;inset:100px auto auto 100px;display:flex;align-items:center;gap:${gap}px;flex-direction:${stacked ? 'column' : 'row'}`
      const button = document.createElement('button')
      button.style.cssText = 'width:80px;height:40px;flex:none'
      const copy = node.cloneNode(true)
      host.append(...(side === 'above' || side === 'before' ? [button, copy] : [copy, button]))
      const { left, top, width, height } = button.getBoundingClientRect()
      let lost = 0
      for (let at = 0.5; at < (stacked ? height : width); at++) {
        const x = left + (stacked ? width / 2 : at)
        const y = top + (stacked ? at : height / 2)
        if (document.elementFromPoint(x, y) !== button) lost++
      }
      host.remove()
      return lost
    },
    { side, gap },
  )
}

test('a button near a Switch loses no more than the documented reach', async ({
  browser,
  baseURL,
}) => {
  await withPointer(browser, baseURL, true, async (page) => {
    await openStory(page, 'inputs-switch--checked')
    const lost: Record<string, number> = {}
    for (const side of ['above', 'below', 'before', 'after'] as const) {
      for (const gap of [0, 4, 8]) {
        lost[`${side} ${gap}px`] = await lostByNeighbour(page.getByRole('switch'), side, gap)
      }
    }
    // Later siblings are drawn over the area. Earlier ones lose what is left of its 4px above and
    // 7px beside, the same as next to a Checkbox.
    expect(lost).toEqual({
      'above 0px': 3,
      'above 4px': 0,
      'above 8px': 0,
      'below 0px': 0,
      'below 4px': 0,
      'below 8px': 0,
      'before 0px': 7,
      'before 4px': 3,
      'before 8px': 0,
      'after 0px': 0,
      'after 4px': 0,
      'after 8px': 0,
    })
  })
})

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
