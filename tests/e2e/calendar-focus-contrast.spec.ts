import { expect, test, type Locator, type Page } from '@playwright/test'
import { LINE_SHARE, SIDES, edgeLines, expectRingOnEverySide, tabOnto } from './chip-focus-ring'

/*
 * #282 / #295: the focus ring on a named-colour chip, a cluster button and a month pill reaches
 * 3:1 against what it borders, in both themes. Each draws two inset bands (#288): 1px of `--ring`
 * at its edge, beside the page, then 2px of its text colour, beside its fill. `--ring` alone
 * measured 1.2-2.5:1 against the fills. This reads the computed bands off the element that draws
 * them, measures each band against its neighbour, and finds both bands in the pixels.
 */

/** WCAG 2.2 non-text contrast floor for a focus indicator. */
const MIN_CONTRAST = 3

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

// Story fixtures are local wall-clock times; pin the zone as playwright.config.ts does.
test.use({ timezoneId: 'America/New_York', deviceScaleFactor: 2 })

type Rgb = readonly [number, number, number]

interface Band {
  readonly colour: string
  readonly spread: string
}

interface FocusPaint {
  /** The inset box-shadow layers, outermost-drawn first. */
  readonly bands: readonly Band[]
  /** `--ring`, the text colour, the fill and the opaque colour behind the fill. */
  readonly ring: string
  readonly text: string
  readonly fill: string
  readonly page: string
}

function rgb(css: string): Rgb {
  const [r, g, b] = css.match(/\d+(\.\d+)?/g)!.map(Number)
  return [r!, g!, b!]
}

function luminance([r, g, b]: Rgb): number {
  const lin = (c: number): number => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/** The bands `el` draws, its colours, the fill under it and the opaque page behind that fill. */
function focusPaint(el: Locator): Promise<FocusPaint> {
  return el.evaluate((node) => {
    const opaque = (c: string): boolean => c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)
    const firstOpaque = (from: Element | null): string => {
      for (let n = from; n !== null; n = n.parentElement) {
        const bg = getComputedStyle(n).backgroundColor
        if (opaque(bg)) return bg
      }
      return 'rgb(255, 255, 255)'
    }
    // The fill is the nearest painted box at or above the element (a cluster button is
    // transparent over its chip); the page is the first painted box above that one.
    let fillEl: Element | null = node
    while (fillEl !== null && !opaque(getComputedStyle(fillEl).backgroundColor)) {
      fillEl = fillEl.parentElement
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
    return {
      bands,
      ring,
      text: cs.color,
      fill: getComputedStyle(fillEl!).backgroundColor,
      page: firstOpaque(fillEl!.parentElement),
    }
  })
}

async function openStory(page: Page, story: string, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${story}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

interface Target {
  readonly label: string
  readonly story: string
  /** The focusable element and the element that draws its ring. */
  readonly find: (page: Page) => { readonly focus: Locator; readonly drawer: Locator }
  /** Whether the `--ring` band borders the page (a cluster button's borders its chip's fill). */
  readonly ringBesidePage: boolean
}

const TARGETS: readonly Target[] = [
  {
    label: 'named-colour week chip',
    story: 'data-weekcalendarview--default',
    find: (page) => {
      const focus = page.getByRole('button', { name: /^Design review/ })
      return { focus, drawer: focus.locator('xpath=..') }
    },
    ringBesidePage: true,
  },
  {
    label: 'cluster button',
    story: 'data-calendareventchip--focus-ring',
    find: (page) => {
      const focus = page
        .getByRole('button', { name: /^Default colour/ })
        .locator('xpath=..')
        .getByRole('button', { name: 'Quick edit' })
      return { focus, drawer: focus }
    },
    ringBesidePage: false,
  },
  {
    label: 'named-colour month pill',
    story: 'data-monthcalendarview--default',
    find: (page) => {
      const focus = page.getByRole('button', { name: /Dentist/ })
      return { focus, drawer: focus }
    },
    ringBesidePage: true,
  },
]

for (const { theme, hex, isDark } of THEMES) {
  for (const { label, story, find, ringBesidePage } of TARGETS) {
    test(`${label}: focus ring reaches 3:1 on both sides (${theme})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 })
      await openStory(page, story, hex, isDark)
      const { focus, drawer } = find(page)
      await drawer.scrollIntoViewIfNeeded()

      // Control: at rest no side has a text-colour line, so the detector isn't reading text.
      const rest = await edgeLines(page, drawer)
      for (const side of SIDES) expect(rest[side].text, `at rest, ${side}`).toBeLessThan(LINE_SHARE)

      await tabOnto(page, focus)
      const paint = await focusPaint(drawer)
      // The measurements, for the JSON report.
      const onFill = `text ${paint.text} on fill ${paint.fill}: ${contrast(paint.text, paint.fill).toFixed(2)}, --ring ${paint.ring} on fill: ${contrast(paint.ring, paint.fill).toFixed(2)}`
      const onPage = ringBesidePage
        ? `; --ring on page ${paint.page}: ${contrast(paint.ring, paint.page).toFixed(2)}`
        : ''
      test.info().annotations.push({ type: 'contrast', description: onFill + onPage })
      expect(paint.bands, `${label}: inset bands`).toEqual([
        { colour: paint.ring, spread: '1px' },
        { colour: paint.text, spread: '3px' },
      ])
      expect(contrast(paint.text, paint.fill), `${label}: text band on the fill`).toBeGreaterThan(
        MIN_CONTRAST,
      )
      if (ringBesidePage) {
        expect(
          contrast(paint.ring, paint.page),
          `${label}: --ring band on the page`,
        ).toBeGreaterThan(MIN_CONTRAST)
      }
      expectRingOnEverySide(await edgeLines(page, drawer), label)
    })
  }
}

/*
 * #301: the two MonthCalendarView focusables #295 left out. A "+N more" popover row draws the same
 * two bands as a pill, against the popover's surface. The today day-number button's old 2px `--ring`
 * ring sat on its `bg-primary` disc at 1:1 (dark) and 1.49:1 (light), so it draws the same two
 * bands: `--ring` at the edge against the cell, the disc's text colour inside against the disc.
 */
const MONTH_STORY = 'data-monthcalendarview--many-events'
/** A day inside the story's May 2026 grid; the clock is pinned to it so a today button exists. */
const TODAY = new Date(2026, 4, 15, 12)

for (const { theme, hex, isDark } of THEMES) {
  test(`more-popover row: focus ring reaches 3:1 on both sides (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await openStory(page, MONTH_STORY, hex, isDark)
    await page.getByRole('button', { name: /more events on/ }).click()
    const dialog = page.getByRole('dialog')
    const focus = dialog.getByRole('button', { name: /Sync/ })
    await focus.scrollIntoViewIfNeeded()

    const rest = await edgeLines(page, focus)
    for (const side of SIDES) expect(rest[side].text, `at rest, ${side}`).toBeLessThan(LINE_SHARE)

    await tabOnto(page, focus)
    const paint = await focusPaint(focus)
    test.info().annotations.push({
      type: 'contrast',
      description: `text ${paint.text} on fill ${paint.fill}: ${contrast(paint.text, paint.fill).toFixed(2)}; --ring ${paint.ring} on popover ${paint.page}: ${contrast(paint.ring, paint.page).toFixed(2)}`,
    })
    expect(paint.bands, 'row: inset bands').toEqual([
      { colour: paint.ring, spread: '1px' },
      { colour: paint.text, spread: '3px' },
    ])
    expect(contrast(paint.text, paint.fill), 'row: text band on the fill').toBeGreaterThan(
      MIN_CONTRAST,
    )
    expect(contrast(paint.ring, paint.page), 'row: --ring band on the popover').toBeGreaterThan(
      MIN_CONTRAST,
    )
    expectRingOnEverySide(await edgeLines(page, focus), 'more-popover row')
  })

  test(`today day-number button: focus ring reaches 3:1 on both sides (${theme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.clock.setFixedTime(TODAY)
    await openStory(page, MONTH_STORY, hex, isDark)
    const focus = page.locator('button[aria-current="date"]')
    await expect(focus).toHaveCount(1)
    await tabOnto(page, focus)
    // The disc is the fill (`bg-primary`) and the cell is the page: the same two bands as a pill.
    const paint = await focusPaint(focus)
    test.info().annotations.push({
      type: 'contrast',
      description: `text ${paint.text} on disc ${paint.fill}: ${contrast(paint.text, paint.fill).toFixed(2)}; --ring ${paint.ring} on disc: ${contrast(paint.ring, paint.fill).toFixed(2)}; on cell ${paint.page}: ${contrast(paint.ring, paint.page).toFixed(2)}`,
    })
    expect(paint.bands, 'today: inset bands').toEqual([
      { colour: paint.ring, spread: '1px' },
      { colour: paint.text, spread: '3px' },
    ])
    expect(contrast(paint.text, paint.fill), 'today: text band on the disc').toBeGreaterThan(
      MIN_CONTRAST,
    )
    expect(contrast(paint.ring, paint.page), 'today: --ring band on the cell').toBeGreaterThan(
      MIN_CONTRAST,
    )
    // No pixel-line check: the disc is a circle, so no side has a straight line to read.
  })
}
