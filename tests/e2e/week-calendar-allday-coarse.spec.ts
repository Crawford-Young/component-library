import { devices, expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * A clickable all-day chip is 15px tall with a mouse; a coarse (touch) pointer gets a 44px target.
 * The row grows with its chips, so they never overlap and the columns stay aligned with the grid.
 */

const STORY = 'data-weekcalendarview--all-day-clickable'
const COARSE_TARGET_PX = 44
const FINE_HEIGHT_PX = 15
/** The gap (`mb-0.5`) under each chip, px. */
const CHIP_GAP_PX = 2
const TOLERANCE_PX = 0.5

interface Layout {
  readonly heights: number[]
  readonly rowBottom: number
  readonly chipsBottom: number
  readonly gridTop: number
  readonly allDayLefts: number[]
  readonly gridLefts: number[]
}

function readLayout(page: Page): Promise<Layout> {
  return page.evaluate(() => {
    const region = document.querySelector('[aria-label="Week calendar"]')!
    const label = [...region.querySelectorAll('div')].find((d) => d.textContent === 'All day')!
    const row = label.parentElement!
    const chips = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect())
    const columns = [...region.querySelectorAll('[data-drag-cell]:first-child')].map((cell) =>
      cell.parentElement!.getBoundingClientRect(),
    )
    return {
      heights: chips.map((r) => r.height),
      rowBottom: row.getBoundingClientRect().bottom,
      chipsBottom: Math.max(...chips.map((r) => r.bottom)),
      gridTop: columns[0]!.top,
      allDayLefts: [...row.children].slice(1).map((c) => c.getBoundingClientRect().left),
      gridLefts: columns.map((r) => r.left),
    }
  })
}

function expectAligned({ allDayLefts, gridLefts }: Layout): void {
  expect(allDayLefts).toHaveLength(gridLefts.length)
  allDayLefts.forEach((left, i) => expect(left).toBeCloseTo(gridLefts[i]!, 0))
}

test('a mouse keeps the 15px all-day chip', async ({ page }) => {
  await openStory(page, STORY)
  const layout = await readLayout(page)
  expect(layout.heights).toHaveLength(2)
  for (const h of layout.heights)
    expect(Math.abs(h - FINE_HEIGHT_PX)).toBeLessThanOrEqual(TOLERANCE_PX)
  expectAligned(layout)
})

const { defaultBrowserType: _browser, ...phone } = devices['Pixel 7']

test.describe('coarse pointer', () => {
  test.use(phone)

  test('an all-day chip is 44px tall, inside its row, with the grid under it', async ({ page }) => {
    await openStory(page, STORY)
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    const layout = await readLayout(page)
    for (const h of layout.heights) expect(h).toBeGreaterThanOrEqual(COARSE_TARGET_PX)
    expect(layout.chipsBottom).toBeLessThanOrEqual(layout.rowBottom)
    expect(layout.rowBottom).toBeLessThanOrEqual(layout.gridTop + TOLERANCE_PX)
    expectAligned(layout)
  })

  test('two all-day chips on one day stack without overlapping, and each takes its tap', async ({
    page,
  }) => {
    await openStory(page, STORY)
    // A second chip in the first one's cell, as two events on one day draw.
    const [first, second] = await page.evaluate(() => {
      const chip = [...document.querySelectorAll('button')].find((b) =>
        b.textContent!.startsWith('Conference,'),
      )!
      const copy = chip.cloneNode(true) as HTMLElement
      chip.after(copy)
      return [chip, copy].map((el) => {
        const { top, bottom } = el.getBoundingClientRect()
        return { top, bottom }
      })
    })
    expect(second!.top - first!.bottom).toBeCloseTo(CHIP_GAP_PX, 0)
    expect(second!.bottom - second!.top).toBeGreaterThanOrEqual(COARSE_TARGET_PX)

    const box = (await page.getByRole('button', { name: 'Holiday' }).boundingBox())!
    // The last pixels of the target, past the 15px it had.
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height - 2)
    await expect(page.getByText('Opened: Holiday')).toBeVisible()
  })
})
