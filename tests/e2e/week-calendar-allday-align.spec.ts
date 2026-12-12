import { expect, test, type Page } from '@playwright/test'

/*
 * #348: a long, `truncate`d all-day title must not widen its column in the all-day row's own
 * grid. The ExpandedDate story carries long all-day titles; `expandedDate` is pointed out of range
 * so the default template applies, then a day header is clicked to try the header-click template.
 */

const TOLERANCE_PX = 1
const DAY_COUNT = 7
const CLICKED_HEADER = /^Fri 8$/
const STORY_URL =
  '/iframe.html?id=data-weekcalendarview--expanded-date&viewMode=story&args=expandedDate:2000-01-01'

interface Columns {
  readonly header: readonly number[]
  readonly allDay: readonly number[]
  readonly grid: number[]
}

async function openStory(page: Page): Promise<void> {
  await page.goto(STORY_URL)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
}

async function readLefts(page: Page): Promise<Columns> {
  return page.evaluate(() => {
    const left = (el: Element): number => el.getBoundingClientRect().left
    const region = document.querySelector('[aria-label="Week calendar"]')!
    const header = [...region.querySelectorAll('button[aria-pressed]')].map(left)
    const allDayLabel = [...region.querySelectorAll('div')].find(
      (d) => d.textContent === 'All day',
    )!
    const allDay = [...allDayLabel.parentElement!.children].slice(1).map(left)
    const grid = [...region.querySelectorAll('[data-drag-cell]:first-child')].map((cell) =>
      left(cell.parentElement!),
    )
    return { header, allDay, grid }
  })
}

function expectAligned({ header, allDay, grid }: Columns): void {
  expect(header).toHaveLength(DAY_COUNT)
  expect(allDay).toHaveLength(DAY_COUNT)
  expect(grid).toHaveLength(DAY_COUNT)
  for (let i = 0; i < DAY_COUNT; i++) {
    expect(Math.abs(allDay[i] - header[i])).toBeLessThan(TOLERANCE_PX)
    expect(Math.abs(grid[i] - header[i])).toBeLessThan(TOLERANCE_PX)
  }
}

for (const width of [390, 1280]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('default template: header, all-day row and grid columns share left edges', async ({
      page,
    }) => {
      await openStory(page)
      expectAligned(await readLefts(page))
    })

    test('after a header click: the three rows still share left edges', async ({ page }) => {
      await openStory(page)
      await page.getByRole('button', { name: CLICKED_HEADER }).click()
      expectAligned(await readLefts(page))
    })
  })
}
