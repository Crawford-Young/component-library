import { expect, test, type Locator, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Phone widths at 200% text (root font size): a time input wraps so every one of its controls is
 * whole, inside the screen and inside whatever holds it. At 100% text it stays on one row.
 */

test.use({ timezoneId: 'America/New_York' })

const WIDTHS = [320, 390] as const
const HEIGHT = 640
const MIN_TARGET = 24
/** Every button and field of a time input, by accessible name. */
const CONTROL = /^(?:(?:Decrement|Increment) (?:hour|minute)|AM|PM|.*\b(?:hour|minute))$/

async function show(page: Page, story: string, width: number, zoom: boolean): Promise<void> {
  await page.setViewportSize({ width, height: HEIGHT })
  await openStory(page, story, { background: '09090b' })
  if (zoom) await page.addStyleTag({ content: 'html { font-size: 200% }' })
}

/** The controls in `scope` that leave the screen or `scope`, or that something else covers. */
async function faults(scope: Locator, expected: number): Promise<string[]> {
  const controls = scope.locator('button, input')
  const found: string[] = []
  let seen = 0
  for (const control of await controls.all()) {
    const name = await control.evaluate((el) => el.getAttribute('aria-label') ?? '')
    if (!CONTROL.test(name)) continue
    seen += 1
    const fault = await control.evaluate((el, minWidth) => {
      // Vertical scrolling only: panning sideways would bring a control that runs off back.
      el.scrollIntoView({ block: 'center', inline: 'nearest' })
      window.scrollTo(0, window.scrollY)
      const r = el.getBoundingClientRect()
      const holder = el.closest('[role="dialog"]')?.getBoundingClientRect()
      const left = Math.max(0, holder?.left ?? 0)
      const right = Math.min(window.innerWidth, holder?.right ?? window.innerWidth)
      if (r.left < left - 0.5 || r.right > right + 0.5) {
        return `spans ${Math.round(r.left)}-${Math.round(r.right)}`
      }
      if (r.width < minWidth) return `is ${Math.round(r.width)}px wide`
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return hit === el ? null : 'is covered'
    }, MIN_TARGET)
    if (fault !== null) found.push(`${name} ${fault}`)
  }
  expect(seen).toBe(expected)
  return found
}

/** The distinct rows (by vertical middle) the named buttons sit on. */
async function rows(scope: Locator, names: readonly string[]): Promise<number> {
  const middles = await Promise.all(
    names.map(async (name) => {
      const box = (await scope.getByRole('button', { name, exact: true }).first().boundingBox())!
      return Math.round(box.y + box.height / 2)
    }),
  )
  return new Set(middles).size
}

const ROW_12H = ['Decrement hour', 'Increment minute', 'PM']
const BARE = [
  { story: 'ui-timeinput--default', controls: 8 },
  { story: 'ui-timeinput--form-size', controls: 8 },
  { story: 'ui-timeinput--twenty-four-hour', controls: 6 },
  // Two inputs each.
  { story: 'inputs-tasktimefields--default', controls: 16 },
  { story: 'inputs-tasktimefields--twenty-four-hour', controls: 12 },
]

for (const width of WIDTHS) {
  for (const { story, controls } of BARE) {
    test(`${story} keeps every control reachable at ${width}px and 200% text`, async ({ page }) => {
      await show(page, story, width, true)
      expect(await faults(page.locator('#storybook-root'), controls)).toEqual([])
    })
  }

  test(`the create popover's times are reachable at ${width}px and 200% text`, async ({ page }) => {
    await show(page, 'data-weekcalendarview--interactive', width, true)
    await page.getByRole('button', { name: 'New event on Sunday, May 3' }).focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'New event' })
    await expect(dialog).toBeVisible()
    await expect.poll(() => faults(dialog, 16)).toEqual([])
  })

  test(`the edit popover's times are reachable at ${width}px and 200% text`, async ({ page }) => {
    await show(page, 'data-weekcalendarview--edit-and-delete', width, true)
    await page.getByRole('button', { name: /^Click to edit/ }).focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Edit', exact: true }).click()
    await expect.poll(() => faults(dialog, 16)).toEqual([])
  })
}

test('AM/PM takes a second row only when there is no room', async ({ page }) => {
  await show(page, 'ui-timeinput--default', 440, true)
  const root = page.locator('#storybook-root')
  expect(await rows(root, ['Decrement hour', 'Increment minute'])).toBe(1)
  expect(await rows(root, ROW_12H)).toBe(2)
  await show(page, 'ui-timeinput--default', 1280, true)
  expect(await rows(root, ROW_12H)).toBe(1)
})

for (const width of [...WIDTHS, 1280]) {
  test(`at 100% text and ${width}px each time input is one row`, async ({ page }) => {
    for (const story of ['ui-timeinput--default', 'ui-timeinput--form-size']) {
      await show(page, story, width, false)
      expect(await rows(page.locator('#storybook-root'), ROW_12H)).toBe(1)
    }
    await show(page, 'inputs-tasktimefields--default', width, false)
    expect(await rows(page.locator('#storybook-root'), ROW_12H)).toBe(1)
  })
}
