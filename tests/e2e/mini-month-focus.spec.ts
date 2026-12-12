import { expect, test, type Locator, type Page } from '@playwright/test'
import { AA_NON_TEXT, contrast } from './contrast'
import { tabOnto } from './chip-focus-ring'

/*
 * #340: a MiniMonth day's keyboard focus indicator reaches 3:1 in both themes. The plain
 * `ring-ring` ring was invisible on the `bg-primary` selected day in dark (ring == fill) and faint
 * in light, so every day draws the two inset bands a calendar chip and the month view's today
 * button draw (#288, #301): 1px of `--ring` at the edge against the surrounding surface, then 2px
 * of the text colour against the day's own fill. Read from computed styles.
 */

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

/** Story value is Dec 6 2026 with Dec 6-12 highlighted; the clock is pinned to Dec 14 (today). */
const TODAY = new Date(2026, 11, 14, 12)
const DAYS = [
  { label: 'selected', name: /^Sunday, December 6, 2026/ },
  { label: 'in-range', name: /^Tuesday, December 8, 2026/ },
  { label: 'today', name: /^Monday, December 14, 2026/ },
  { label: 'plain', name: /^Sunday, December 20, 2026/ },
  { label: 'outside-month', name: /^Sunday, January 3, 2027/ },
] as const

type Rgb = readonly [number, number, number]

function rgb(css: string): Rgb {
  const [r, g, b] = css.match(/\d+(\.\d+)?/g)!.map(Number)
  return [r!, g!, b!]
}

function ratio(a: string, b: string): number {
  return contrast(rgb(a), rgb(b))
}

interface Paint {
  readonly bands: readonly { readonly colour: string; readonly spread: string }[]
  readonly ring: string
  readonly text: string
  readonly fill: string
  readonly surface: string
}

function paintOf(el: Locator): Promise<Paint> {
  return el.evaluate((node) => {
    const opaque = (c: string): boolean => c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)
    const firstOpaque = (from: Element | null): string => {
      for (let n = from; n !== null; n = n.parentElement) {
        const bg = getComputedStyle(n).backgroundColor
        if (opaque(bg)) return bg
      }
      return 'rgb(255, 255, 255)'
    }
    const probe = document.createElement('div')
    probe.style.color = `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--ring')})`
    document.body.appendChild(probe)
    const ring = getComputedStyle(probe).color
    probe.remove()
    const cs = getComputedStyle(node)
    const bands = (cs.boxShadow.match(/rgba?\([^)]+\)[^,]*/g) ?? [])
      .map((l) => l.trim())
      .filter((l) => l.endsWith('inset'))
      .map((l) => ({
        colour: l.match(/rgba?\([^)]+\)/)![0],
        spread: l.replace(/^rgba?\([^)]+\)\s*/, '').split(/\s+/)[3]!,
      }))
    const own = cs.backgroundColor
    const surface = firstOpaque(node.parentElement)
    return { bands, ring, text: cs.color, fill: opaque(own) ? own : surface, surface }
  })
}

async function open(page: Page, hex: string, isDark: boolean): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.clock.setFixedTime(TODAY)
  await page.goto(
    `/iframe.html?id=inputs-minimonth--default&viewMode=story&globals=backgrounds.value:!hex(${hex})`,
  )
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

for (const { theme, hex, isDark } of THEMES) {
  for (const { label, name } of DAYS) {
    test(`mini-month ${label} day: focus indicator reaches 3:1 (${theme})`, async ({ page }) => {
      await open(page, hex, isDark)
      const day = page.getByRole('button', { name })
      // Roving tabindex: Tab onto the selected day, then move focus on with the keyboard modality
      // kept, so `:focus-visible` still matches the target (asserted).
      await tabOnto(page, page.getByRole('button', { name: DAYS[0].name }))
      await day.focus()
      await expect(day).toBeFocused()
      expect(await day.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
      const p = await paintOf(day)
      test.info().annotations.push({
        type: 'contrast',
        description: `bands ${JSON.stringify(p.bands)}; ring ${p.ring} on surface ${p.surface}: ${ratio(p.ring, p.surface).toFixed(2)}, ring on fill ${p.fill}: ${ratio(p.ring, p.fill).toFixed(2)}; text ${p.text} on fill: ${ratio(p.text, p.fill).toFixed(2)}`,
      })
      expect(p.bands, `${label}: inset bands`).toEqual([
        { colour: p.ring, spread: '1px' },
        { colour: p.text, spread: '3px' },
      ])
      expect(ratio(p.ring, p.surface), `${label}: --ring band on the surface`).toBeGreaterThan(
        AA_NON_TEXT,
      )
      expect(ratio(p.text, p.fill), `${label}: text band on the fill`).toBeGreaterThan(AA_NON_TEXT)
    })
  }
}
