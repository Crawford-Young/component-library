import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/*
 * #357: since #348 (`minmax(0, 1fr)` tracks) a day column can shrink below its header label, and
 * "Wed" / "Thu" spilled over the neighbouring headers at about 240px (dayCount 7). The header
 * button must clip its content, so no label pixel is drawn outside its own button.
 */

const STORIES = ['default', 'phone-width']
const WIDTHS = [200, 240, 300]
const THEMES = [
  { name: 'dark', value: '!hex(09090b)' },
  { name: 'light', value: '!hex(ffffff)' },
]
const HEADER = 'button[aria-pressed]'
const EDGE_TOLERANCE_PX = 0.5
const SHORT_LABEL_MAX_CHARS = 2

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

    test(`visible day labels fit their button, short when narrow: ${width}px`, async ({ page }) => {
      await page.goto('/iframe.html?id=data-weekcalendarview--phone-width&viewMode=story')
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      const rows = await page.evaluate((sel) => {
        const out: { text: string; fits: boolean; srOnly: string }[] = []
        for (const btn of document.querySelectorAll<HTMLElement>(sel)) {
          const label = btn.querySelector('div')
          const span = label?.querySelector('span')
          if (!label || !span) continue
          const sr = getComputedStyle(span).position === 'absolute'
          // Narrow: the ::before pseudo-element is the visible label; wide: the span's own text.
          const pseudo = getComputedStyle(label, '::before').content
          const drawn = pseudo === 'none' || pseudo === 'normal' ? '' : pseudo
          const text = sr ? drawn.replace(/^"|"( \/ "")?$/g, '') : (span.textContent ?? '')
          out.push({
            text,
            fits: label.scrollWidth <= label.clientWidth,
            srOnly: sr ? (span.textContent ?? '') : '',
          })
        }
        return out
      }, HEADER)
      expect(rows).toHaveLength(7)
      for (const day of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
        await expect(page.getByRole('button', { name: new RegExp(`^${day} \\d+$`) })).toHaveCount(1)
      }
      for (const row of rows) expect(row.fits, JSON.stringify(row)).toBe(true)
      if (width === 200) {
        // #420: too narrow even for two letters, the label is not drawn; only the date shows.
        // The accessible name is unchanged: the sr-only 3-letter text stays in the button.
        for (const row of rows) {
          expect(row.text, JSON.stringify(row)).toBe('')
          expect(row.srOnly).toMatch(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)$/)
        }
      } else if (width === 240) {
        for (const row of rows) {
          expect(row.text.length).toBeLessThanOrEqual(SHORT_LABEL_MAX_CHARS)
          // The visible short label is a prefix of the accessible 3-letter one.
          expect(row.srOnly.startsWith(row.text), JSON.stringify(row)).toBe(true)
          expect(row.srOnly).toMatch(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)$/)
        }
        expect(new Set(rows.map((r) => r.text)).size).toBe(7)
      } else {
        expect(rows.map((r) => r.text)).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])
      }
    })

    for (const theme of THEMES) {
      test(`axe clean with short labels: ${width}px (${theme.name})`, async ({ page }) => {
        await page.goto(
          `/iframe.html?id=data-weekcalendarview--phone-width&viewMode=story&globals=backgrounds.value:${theme.value}`,
        )
        await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
        const results = await new AxeBuilder({ page })
          .include(HEADER)
          .withRules(['color-contrast', 'button-name'])
          .analyze()
        expect(results.violations.map((v) => v.id)).toEqual([])
      })
    }
  })
}
