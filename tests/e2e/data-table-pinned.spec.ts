import { expect, test } from '@playwright/test'

// #217: a pinned first column stays in place while the table scrolls sideways, covers what
// scrolls under it, and its tree expander stays clickable. Layout only exists in a browser.
const STORY = 'data-datatable--pinned-first-column'
const SCROLL_PX = 400
const THEMES = [
  { theme: 'dark', query: '', dark: true },
  { theme: 'light', query: '&globals=backgrounds.value:!hex(ffffff)', dark: false },
] as const

for (const { theme, query, dark } of THEMES) {
  test(`DataTable pinned first column stays put during horizontal scroll (${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 900, height: 600 })
    await page.goto(`/iframe.html?id=${STORY}&viewMode=story${query}`)
    await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(dark)

    const result = await page.evaluate((scrollPx) => {
      const table = document.querySelector('#storybook-root table')!
      const frame = table.parentElement!
      const firstCells = (): HTMLElement[] =>
        Array.from(table.querySelectorAll<HTMLElement>('tr > :first-child'))
      const secondHead = table.querySelector<HTMLElement>('thead th:nth-child(2)')!
      const before = firstCells().map((c) => c.getBoundingClientRect().left)
      const secondBefore = secondHead.getBoundingClientRect().left
      frame.scrollLeft = scrollPx
      const after = firstCells().map((c) => c.getBoundingClientRect().left)
      const covering = firstCells().map((c) => {
        const r = c.getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width - 4, r.top + r.height / 2)
        return c.contains(hit)
      })
      const backgrounds = firstCells().map((c) => getComputedStyle(c).backgroundColor)
      return {
        scrollWidth: frame.scrollWidth,
        clientWidth: frame.clientWidth,
        scrolled: frame.scrollLeft,
        before,
        after,
        secondMoved: secondBefore - secondHead.getBoundingClientRect().left,
        covering,
        backgrounds,
      }
    }, SCROLL_PX)

    expect(result.scrollWidth).toBeGreaterThan(result.clientWidth)
    expect(result.scrolled).toBeGreaterThan(0)
    expect(result.secondMoved).toBeCloseTo(result.scrolled, 0)
    expect(result.after).toEqual(result.before)
    expect(result.covering.every(Boolean)).toBe(true)
    for (const bg of result.backgrounds) {
      expect(bg).not.toBe('rgba(0, 0, 0, 0)')
      expect(bg).not.toMatch(/rgba\(.*, 0(\.\d+)?\)$/)
    }

    // WCAG 2.4.11: a control focused while scrolled under the pinned column is scrolled clear.
    await page.evaluate(() => {
      document.querySelector('#storybook-root table')!.parentElement!.scrollLeft = 320
    })
    await page.getByRole('button', { name: /^Status/ }).focus()
    await page.keyboard.press('Shift+Tab')
    const owner = page.getByRole('button', { name: /^Owner/ })
    await expect(owner).toBeFocused()
    const visible = await owner.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + 2, r.top + r.height / 2))
    })
    expect(visible).toBe(true)

    // Focus on the pinned column's own expander must not jump the scroll.
    const frameScroll = (): Promise<number> =>
      page.evaluate(
        () => document.querySelector('#storybook-root table')!.parentElement!.scrollLeft,
      )
    const before = await frameScroll()
    await page.getByRole('button', { name: 'Collapse Repo strate' }).focus()
    expect(await frameScroll()).toBe(before)

    // The expander in the pinned cell still works after scrolling.
    await page.getByRole('button', { name: 'Collapse Repo strate' }).click()
    await expect(page.getByRole('button', { name: 'Expand Repo strate' })).toBeVisible()
  })
}
