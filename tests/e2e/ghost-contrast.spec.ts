import { expect, test, type Page } from '@playwright/test'

/*
 * #279: the drag ghost's text must reach AA against what shows behind it, counting every opacity
 * on the way (the text's own and its frame's), not just the computed text colour.
 */
const AA = 4.5
const DRAG_PX = 60
const DRAG_STEPS = 6
const MAX_CHANNEL = 255

const stories = [
  { name: 'named colour', id: 'data-weekcalendarview--interactive', chip: /^Drag to move/ },
  { name: 'custom colour', id: 'data-weekcalendarview--custom-colors', chip: /^Sunrise run/ },
] as const

const themes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

interface Layers {
  readonly text: readonly number[]
  readonly fill: readonly number[]
  readonly backdrop: readonly number[]
  readonly textOpacity: number
  readonly frameOpacity: number
}

async function measureLayers(page: Page): Promise<Layers> {
  return page
    .getByTestId('ghost-event')
    .first()
    .evaluate((frame) => {
      const parse = (value: string): number[] => {
        const m = value.match(/[\d.]+/g) ?? []
        const [r = 0, g = 0, b = 0, a = 1] = m.map(Number)
        return [r, g, b, a]
      }
      const label = frame.querySelector('span') ?? frame
      let behind: Element | null = frame.parentElement
      let backdrop = [255, 255, 255, 0]
      while (behind !== null && backdrop[3] === 0) {
        backdrop = parse(getComputedStyle(behind).backgroundColor)
        behind = behind.parentElement
      }
      return {
        text: parse(getComputedStyle(label).color),
        fill: parse(getComputedStyle(frame).backgroundColor),
        backdrop,
        textOpacity: Number(getComputedStyle(label).opacity),
        frameOpacity: Number(getComputedStyle(frame).opacity),
      }
    })
}

function blend(top: readonly number[], alpha: number, under: readonly number[]): number[] {
  return [0, 1, 2].map((i) => top[i]! * alpha + under[i]! * (1 - alpha))
}

function luminance(rgb: readonly number[]): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / MAX_CHANNEL
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

function ratio(a: readonly number[], b: readonly number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

for (const { theme, hex, isDark } of themes) {
  for (const { name, id, chip } of stories) {
    test(`drag ghost text reaches AA on its fill, ${name} (${theme})`, async ({ page }) => {
      await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
        .toBe(isDark)
      const b = (await page.getByRole('button', { name: chip }).first().boundingBox())!
      const x = b.x + b.width / 2
      const y = b.y + b.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + DRAG_PX, { steps: DRAG_STEPS })
      await expect(page.getByTestId('ghost-event').first()).toBeAttached()
      const l = await measureLayers(page)
      await page.mouse.up()
      // What the eye sees: the label inside the frame, then the whole frame over its backdrop.
      const inner = blend(l.text, l.textOpacity * l.text[3]!, l.fill)
      const fill = blend(l.fill, l.frameOpacity, l.backdrop)
      const text = blend(inner, l.frameOpacity, l.backdrop)
      expect(ratio(text, fill)).toBeGreaterThanOrEqual(AA)
    })
  }
}
