import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * Phone widths and 200% text (root font size): the calendar nav bar wraps its selects instead of
 * clipping or covering them, date pickers stay inside the viewport and scroll, and month day
 * numbers stay in their column.
 */

test.use({ timezoneId: 'America/New_York' })

const WIDTHS = [320, 390] as const
const MIN_TARGET = 24
const HEIGHT = 640

async function show(page: Page, story: string, width: number, zoom = false): Promise<void> {
  await page.setViewportSize({ width, height: HEIGHT })
  await openStory(page, story, { background: '09090b' })
  if (zoom) await page.addStyleTag({ content: 'html { font-size: 200% }' })
}

for (const width of WIDTHS) {
  test(`at 200% text and ${width}px every nav bar control is whole and on top`, async ({
    page,
  }) => {
    await show(page, 'data-calendarnavbar--default', width, true)
    const faults = await page.locator('#storybook-root').evaluate((root) => {
      const out: string[] = []
      for (const el of root.querySelectorAll<HTMLElement>('button, select')) {
        const name = el.getAttribute('aria-label') ?? el.textContent ?? el.tagName
        const r = el.getBoundingClientRect()
        if (r.left < 0 || r.right > window.innerWidth) out.push(`${name} leaves the viewport`)
        // Three points across: a neighbour painted over any of them takes the hit.
        for (const x of [r.left + 3, r.left + r.width / 2, r.right - 3]) {
          if (document.elementFromPoint(x, r.top + r.height / 2) !== el) {
            out.push(`${name} is covered at ${Math.round(x)}`)
          }
        }
      }
      const month = root.querySelector<HTMLSelectElement>('select[aria-label="Month"]')!
      // Its natural width: what the longest month name needs.
      const natural = month.cloneNode(true) as HTMLSelectElement
      natural.style.position = 'absolute'
      document.body.append(natural)
      if (month.getBoundingClientRect().width < natural.getBoundingClientRect().width - 0.5) {
        out.push('Month is narrower than its names')
      }
      natural.remove()
      return out
    })
    expect(faults).toEqual([])
  })
}

test('nav bar selects are at least 24px tall, on one row at 100% text', async ({ page }) => {
  await show(page, 'data-calendarnavbar--default', 1280)
  const boxes = await page.getByRole('combobox').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect()
      return { top: r.top, height: r.height }
    }),
  )
  expect(boxes).toHaveLength(3)
  for (const box of boxes) expect(box.height).toBeGreaterThanOrEqual(MIN_TARGET)
  expect(new Set(boxes.map((b) => b.top)).size).toBe(1)
})

for (const story of ['default', 'with-dropdown-navigation', 'range']) {
  for (const width of WIDTHS) {
    for (const zoom of [false, true]) {
      test(`the ${story} date picker stays in a ${width}px viewport${zoom ? ' at 200% text' : ''}`, async ({
        page,
      }) => {
        await show(page, `inputs-datepicker--${story}`, width, zoom)
        await page.locator('#storybook-root button').first().click()
        const dialog = page.getByRole('dialog')
        await expect(dialog).toBeVisible()
        // Radix places the box after it opens, so wait for the measurement to settle.
        await expect
          .poll(async () => {
            const box = (await dialog.boundingBox())!
            return (
              box.x >= 0 &&
              box.y >= 0 &&
              box.x + box.width <= width + 0.5 &&
              box.y + box.height <= HEIGHT + 0.5
            )
          })
          .toBe(true)
        // What does not fit is reached by scrolling the box.
        const lastDay = dialog.getByRole('gridcell').locator('button').last()
        await lastDay.scrollIntoViewIfNeeded()
        await expect(lastDay).toBeInViewport({ ratio: 1 })
      })
    }
  }
}

test('at 320px and 200% text month day numbers stay in their column, unclipped', async ({
  page,
}) => {
  await show(page, 'data-monthcalendarview--default', 320, true)
  const faults = await page.getByRole('gridcell').evaluateAll((cells) =>
    cells.flatMap((cell) => {
      const button = cell.querySelector('button')!
      const range = document.createRange()
      range.selectNodeContents(button)
      const box = cell.getBoundingClientRect()
      const clipped = [button.getBoundingClientRect(), range.getBoundingClientRect()].some(
        (r) => r.left < box.left - 0.5 || r.right > box.right + 0.5,
      )
      return clipped ? [button.textContent] : []
    }),
  )
  expect(faults).toEqual([])
})
