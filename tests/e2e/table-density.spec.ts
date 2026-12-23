import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

// Table density: a one-line body row is 48px, and header text starts where cell text starts.
// Real boxes only exist in a browser.
const STORIES = [
  'data-table--simple',
  'data-datatable--default',
  'data-datatable--tree-rows',
] as const
const ROW_HEIGHT = 48
const BORDER = 1
const SIDE_PADDING = 12

interface Column {
  readonly head: number
  readonly cell: number
  /** Cell content start, from the cell's own left edge. */
  readonly inset: number
}

/**
 * Per column of the first body row: where the header's text starts and where the first cell's
 * content (text, expander icon or leaf spacer; screen-reader text aside) starts.
 */
function readColumns(page: Page): Promise<Column[]> {
  return page.evaluate(() => {
    const contentLeft = (cell: Element): number => {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_ALL)
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        if (node.parentElement!.closest('.sr-only') !== null) continue
        if (node instanceof Element) {
          if (node.matches('td > div, td > span[aria-hidden="true"], svg')) {
            return node.getBoundingClientRect().left
          }
        } else if (node.textContent!.trim() !== '') {
          const range = document.createRange()
          range.selectNodeContents(node)
          return range.getBoundingClientRect().left
        }
      }
      throw new Error('empty cell')
    }
    const table = document.querySelector('#storybook-root table')!
    const heads = Array.from(table.querySelectorAll('thead th'))
    const cells = Array.from(table.querySelector('tbody tr')!.querySelectorAll('td'))
    return heads.map((head, i) => ({
      head: contentLeft(head),
      cell: contentLeft(cells[i]!),
      inset: contentLeft(cells[i]!) - cells[i]!.getBoundingClientRect().left,
    }))
  })
}

for (const story of STORIES) {
  test(`table density: 48px rows and aligned left edges (${story})`, async ({ page }) => {
    await openStory(page, story)

    const heights = await page
      .locator('#storybook-root tbody tr')
      .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height))
    expect(heights.length).toBeGreaterThan(0)
    for (const height of heights) {
      expect(Math.abs(height - ROW_HEIGHT)).toBeLessThanOrEqual(BORDER)
    }

    const columns = await readColumns(page)
    expect(columns.length).toBeGreaterThan(1)
    for (const column of columns) {
      // These stories have no right-aligned column, so every column shares a left edge.
      expect(Math.abs(column.inset - SIDE_PADDING)).toBeLessThanOrEqual(BORDER)
      expect(Math.abs(column.head - column.cell)).toBeLessThanOrEqual(BORDER)
    }
  })
}

// The 44px touch expander must not reach past its cell, where the scroll frame would clip it.
test('table density: the touch expander stays inside its cell', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL: baseURL!, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await openStory(page, 'data-datatable--tree-rows')
  const expander = page.getByRole('button', { name: /^(expand|collapse) (?!all)/i }).first()
  const button = (await expander.boundingBox())!
  const cell = (await page.locator('#storybook-root tbody td').first().boundingBox())!
  expect(button.width).toBe(44)
  expect(button.x).toBeGreaterThanOrEqual(cell.x)
  await context.close()
})
