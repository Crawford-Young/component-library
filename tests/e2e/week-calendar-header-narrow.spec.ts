import { expect, test } from '@playwright/test'

/*
 * #357: since #348 (`minmax(0, 1fr)` tracks) a day column can shrink below its header label, and
 * "Wed" / "Thu" spilled over the neighbouring headers at about 240px (dayCount 7). The header
 * button must clip its content, so no label pixel is drawn outside its own button.
 */

const STORIES = ['default', 'phone-width']
const WIDTHS = [240, 300]
const THEMES = [
  { name: 'dark', value: '!hex(09090b)' },
  { name: 'light', value: '!hex(ffffff)' },
]
const HEADER = 'button[aria-pressed]'
const EDGE_TOLERANCE_PX = 0.5

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 844 } })
    for (const theme of THEMES) {
      for (const story of STORIES) {
        test(`day-header labels stay inside their button: ${story} (${theme.name})`, async ({
          page,
        }) => {
          await page.goto(
            `/iframe.html?id=data-weekcalendarview--${story}&viewMode=story&globals=backgrounds.value:${theme.value}`,
          )
          await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
          const { checked, spills } = await page.evaluate(
            ({ sel, tol }) => {
              const out: string[] = []
              let seen = 0
              for (const btn of document.querySelectorAll<HTMLElement>(sel)) {
                if (!btn.querySelector('div')) continue
                seen += 1
                const box = btn.getBoundingClientRect()
                const clips = getComputedStyle(btn).overflowX !== 'visible'
                for (const line of btn.querySelectorAll('div')) {
                  const range = document.createRange()
                  range.selectNodeContents(line)
                  const r = range.getBoundingClientRect()
                  if (!clips && (r.left < box.left - tol || r.right > box.right + tol)) {
                    out.push(
                      `${line.textContent}: ${r.left}-${r.right} vs ${box.left}-${box.right}`,
                    )
                  }
                }
              }
              return { checked: seen, spills: out }
            },
            { sel: HEADER, tol: EDGE_TOLERANCE_PX },
          )
          expect(checked).toBeGreaterThan(0)
          expect(spills).toEqual([])
        })
      }
    }
  })
}
