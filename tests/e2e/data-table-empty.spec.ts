import { expect, test } from '@playwright/test'

// #229: the "No results." row stays readable in a table wider than its scroll frame, with and
// without a pinned first column (#217). Layout only exists in a browser.
const STORIES = ['data-datatable--empty-wide', 'data-datatable--empty-wide-unpinned'] as const
const SCROLL_PX = 400
const THEMES = [
  { theme: 'dark', query: '', dark: true },
  { theme: 'light', query: '&globals=backgrounds.value:!hex(ffffff)', dark: false },
] as const

for (const story of STORIES) {
  for (const { theme, query, dark } of THEMES) {
    test(`DataTable empty message stays inside the frame ${story} (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: 900, height: 600 })
      await page.goto(`/iframe.html?id=${story}&viewMode=story${query}`)
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(dark)

      const read = (scrollPx: number) =>
        page.evaluate((px) => {
          const table = document.querySelector('#storybook-root table')!
          const frame = table.parentElement!
          frame.scrollLeft = px
          const message = Array.from(table.querySelectorAll<HTMLElement>('tbody span')).find(
            (el) => el.textContent === 'No results.',
          )!
          const m = message.getBoundingClientRect()
          const f = frame.getBoundingClientRect()
          const hit = document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2)
          return {
            overflows: frame.scrollWidth > frame.clientWidth,
            scrolled: frame.scrollLeft,
            inside: m.left >= f.left && m.right <= f.right && m.width > 0,
            onTop: message.contains(hit),
            colSpan: message.closest('td')!.colSpan,
            leaves: table.querySelectorAll('thead th').length,
          }
        }, scrollPx)

      for (const px of [0, SCROLL_PX]) {
        const result = await read(px)
        expect(result.overflows).toBe(true)
        expect(result.scrolled).toBe(px)
        expect(result.inside).toBe(true)
        expect(result.onTop).toBe(true)
        expect(result.colSpan).toBe(result.leaves)
      }
    })
  }
}
