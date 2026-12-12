import { expect, test, type Page } from '@playwright/test'

/*
 * #339: `expandedDate` widens Wednesday (column 3) of the ExpandedDate story's 7-day week. At
 * 1280px it is twice the others; at 390px the others hold at the 40px floor. Either way the day
 * header cells, all-day cells and hour-grid columns share one set of boxes, and the overlapping
 * chips on the widened day stay inside its column.
 */

const WIDENED = 3
const MIN_COLUMN_PX = 40
const TOLERANCE_PX = 1

interface Span {
  readonly left: number
  readonly width: number
}

interface Columns {
  readonly header: Span[]
  readonly allDay: Span[]
  readonly grid: Span[]
}

async function openStory(page: Page): Promise<void> {
  await page.goto('/iframe.html?id=data-weekcalendarview--expanded-date&viewMode=story')
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

async function readColumns(page: Page): Promise<Columns> {
  return page.evaluate(() => {
    const span = (el: Element): Span => {
      const r = el.getBoundingClientRect()
      return { left: r.left, width: r.width }
    }
    const region = document.querySelector('[aria-label="Week calendar"]')!
    const header = [...region.querySelectorAll('button[aria-pressed]')].map(span)
    const allDayLabel = [...region.querySelectorAll('div')].find(
      (d) => d.textContent === 'All day',
    )!
    const allDay = [...allDayLabel.parentElement!.children].slice(1).map(span)
    const grid = [...region.querySelectorAll('[data-drag-cell]:first-child')].map((cell) =>
      span(cell.parentElement!),
    )
    return { header, allDay, grid }
  })
}

for (const width of [1280, 390]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('headers, all-day row and grid columns line up; none under 40px', async ({ page }) => {
      await openStory(page)
      const { header, allDay, grid } = await readColumns(page)
      expect(header).toHaveLength(7)
      expect(allDay).toHaveLength(7)
      expect(grid).toHaveLength(7)
      for (let i = 0; i < 7; i++) {
        for (const row of [header[i], allDay[i]]) {
          expect(Math.abs(row.left - grid[i].left)).toBeLessThan(TOLERANCE_PX)
          expect(Math.abs(row.width - grid[i].width)).toBeLessThan(TOLERANCE_PX)
        }
        expect(grid[i].width).toBeGreaterThanOrEqual(MIN_COLUMN_PX - TOLERANCE_PX)
      }
      const others = grid.filter((_, i) => i !== WIDENED).map((c) => c.width)
      for (const w of others) expect(Math.abs(w - others[0])).toBeLessThan(TOLERANCE_PX)
      const ratio = grid[WIDENED].width / others[0]
      if (width === 1280) {
        expect(ratio).toBeGreaterThan(1.9)
        expect(ratio).toBeLessThan(2.1)
      } else {
        // Too narrow for 2x at 390px: the others hold at the floor, Wednesday takes the rest.
        expect(Math.abs(others[0] - MIN_COLUMN_PX)).toBeLessThan(TOLERANCE_PX)
        expect(ratio).toBeGreaterThan(1)
      }
    })

    test('the overlapping chips on the widened day stay inside its column', async ({ page }) => {
      await openStory(page)
      const { grid } = await readColumns(page)
      const col = grid[WIDENED]
      for (const name of [/^Planning/, /^Supplier call/]) {
        const chip = (await page.getByRole('button', { name }).locator('xpath=..').boundingBox())!
        expect(chip.x).toBeGreaterThanOrEqual(col.left - TOLERANCE_PX)
        expect(chip.x + chip.width).toBeLessThanOrEqual(col.left + col.width + TOLERANCE_PX)
      }
    })
  })
}
