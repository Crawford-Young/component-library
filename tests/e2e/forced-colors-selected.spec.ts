import { expect, test, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'
import { AA_NON_TEXT, AA_TEXT, contrast } from './contrast'
import { paintOf, type Rgb } from './paint'
import { openStory } from './story'

/*
 * Forced colours (Windows High Contrast) repaint author fills and text and drop box-shadows, so a
 * selected, checked or current state drawn with those alone disappears. Each component below must
 * still tell the two states apart there, by a system-colour fill, a line or a thicker border: a
 * hue change on a 1px border does not count, since a system Highlight can be nearly the text colour.
 */

/** What an element paints in forced colours, read once every fade on the page has ended. */
interface Look {
  readonly fill: Rgb
  readonly text: Rgb
  readonly borderWidth: number
  /** Width of the drawn outline; 0 when there is none. */
  readonly outlineWidth: number
  readonly outlineOffset: number
  readonly outline: Rgb
  readonly adjust: string
}

type Pseudo = '::before' | '::after'

/** `css` colours painted over each other, as one opaque colour. */
function flatten(page: Page, css: readonly string[]): Promise<Rgb> {
  return page.evaluate((colors) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    for (const color of colors) {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
    }
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
    return [r!, g!, b!] as const
  }, css)
}

async function lookOf(target: Locator): Promise<Look> {
  const { fill, text } = await paintOf(target)
  const raw = await target.evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      borderWidth: parseFloat(cs.borderTopWidth),
      outlineWidth: cs.outlineStyle === 'none' ? 0 : parseFloat(cs.outlineWidth),
      outlineOffset: parseFloat(cs.outlineOffset),
      outlineColor: cs.outlineColor,
      adjust: cs.forcedColorAdjust,
    }
  })
  const page = target.page()
  const outline = await flatten(page, [`rgb(${(await canvas(page)).join(' ')})`, raw.outlineColor])
  return { fill, text, outline, ...raw }
}

/** The system colour behind everything in forced colours. */
function canvas(page: Page): Promise<Rgb> {
  return flatten(page, ['Canvas'])
}

/** The fill of `target`'s pseudo-element over the page, or the page when it draws none. */
async function pseudoFill(target: Locator, pseudo: Pseudo): Promise<Rgb> {
  const color = await target.evaluate(
    (el, which) => getComputedStyle(el, which).backgroundColor,
    pseudo,
  )
  return flatten(target.page(), ['Canvas', color])
}

/** Expects `look` to draw an outline that stands out from `behind`. */
function expectOutline(look: Look, behind: Rgb, note: string): void {
  expect(look.outlineWidth, `${note}: outline width`).toBeGreaterThanOrEqual(2)
  expect(contrast(look.outline, behind), `${note}: outline contrast`).toBeGreaterThanOrEqual(
    AA_NON_TEXT,
  )
}

const THEMES = [
  { theme: 'light', background: 'ffffff', colorScheme: 'light' },
  { theme: 'dark', background: '09090b', colorScheme: 'dark' },
] as const

interface Pair {
  readonly name: string
  readonly story: string
  readonly on: (page: Page) => Locator
  readonly off: (page: Page) => Locator
}

/** Controls that turn into a system Highlight box with HighlightText text. */
const FILLED: readonly (Pair & {
  /** Set where the marked element never takes the keyboard's focus itself. */
  readonly noFocus?: true
  readonly viewport?: { readonly width: number; readonly height: number }
})[] = [
  {
    name: 'ToggleGroup single',
    story: 'inputs-togglegroup--always-one-selected',
    on: (p) => p.getByRole('radio', { name: 'Week' }),
    off: (p) => p.getByRole('radio', { name: 'Day' }),
  },
  {
    name: 'ToggleGroup multiple',
    story: 'inputs-togglegroup--multiple',
    on: (p) => p.getByRole('button', { name: 'Bold' }),
    off: (p) => p.getByRole('button', { name: 'Italic' }),
  },
  {
    name: 'ToggleGroup inside tooltips',
    story: 'inputs-togglegroup--with-tooltips',
    on: (p) => p.getByRole('radio', { name: 'Align left' }),
    off: (p) => p.getByRole('radio', { name: 'Align center' }),
  },
  ...(['default', 'outline'] as const).map((variant) => ({
    name: `Toggle ${variant}`,
    story: 'inputs-toggle--on-state',
    on: (p: Page) => p.getByRole('button', { name: `${variant} on` }),
    off: (p: Page) => p.getByRole('button', { name: `${variant} off` }),
  })),
  {
    name: 'CalendarViewSwitcher',
    story: 'inputs-calendarviewswitcher--default',
    on: (p) => p.locator('[role=radio][aria-checked=true]'),
    off: (p) => p.locator('[role=radio][aria-checked=false]').first(),
  },
  {
    name: 'Tabs pills',
    story: 'navigation-tabs--pills',
    on: (p) => p.getByRole('tab', { name: 'Day' }),
    off: (p) => p.getByRole('tab', { name: 'Week' }),
  },
  {
    name: 'FilterChip',
    story: 'display-filterchip--group',
    on: (p) => p.locator('button[aria-pressed=true]'),
    off: (p) => p.locator('button[aria-pressed=false]').first(),
  },
  {
    name: 'PaginationLink',
    story: 'navigation-pagination--default',
    on: (p) => p.getByRole('link', { name: '2', exact: true }),
    off: (p) => p.getByRole('link', { name: '3', exact: true }),
  },
  {
    name: 'PaginationControl',
    story: 'data-paginationcontrol--few-pages',
    on: (p) => p.locator('button[aria-current=page]'),
    off: (p) => p.getByRole('button', { name: /^Go to page \d$/ }).last(),
  },
  {
    name: 'TimeInput AM/PM',
    story: 'ui-timeinput--default',
    on: (p) => p.locator('button[aria-pressed=true]'),
    off: (p) => p.locator('button[aria-pressed=false]'),
  },
  {
    name: 'SidebarItem',
    story: 'layout-sidebar--with-active-item',
    on: (p) => p.getByRole('link', { name: 'Goals' }),
    off: (p) => p.getByRole('link', { name: 'Habits' }),
  },
  {
    name: 'BottomNavItem icon',
    story: 'layout-bottomnav--default',
    on: (p) => p.getByRole('link', { name: 'Calendar' }).locator('> span').first(),
    off: (p) => p.getByRole('link', { name: 'Goals' }).locator('> span').first(),
    noFocus: true,
    // The bar shows below `md` only.
    viewport: { width: 390, height: 844 },
  },
  {
    name: 'MobileNavItem',
    story: 'navigation-mobilenav--open',
    on: (p) => p.getByRole('dialog').locator('a[aria-current=page]'),
    off: (p) => p.getByRole('dialog').locator('a:not([aria-current])').first(),
    // The menu shows below `md` only.
    viewport: { width: 390, height: 844 },
  },
  {
    name: 'Calendar day',
    story: 'inputs-datepicker--calendar-selected',
    on: (p) => p.getByRole('button', { name: /June 17th/ }),
    off: (p) => p.getByRole('button', { name: /June 18th/ }),
  },
]

for (const { theme, background, colorScheme } of THEMES) {
  test.describe(`forced colours (${theme})`, () => {
    test.use({ forcedColors: 'active', colorScheme })

    for (const { name, story, on, off, noFocus, viewport } of FILLED) {
      test(`${name}: selected is filled, unselected is not`, async ({ page }) => {
        if (viewport) await page.setViewportSize(viewport)
        await openStory(page, story, { background })
        const selected = await lookOf(on(page))
        const rest = await lookOf(off(page))
        expect(contrast(selected.fill, rest.fill)).toBeGreaterThanOrEqual(AA_NON_TEXT)
        expect(contrast(selected.text, selected.fill)).toBeGreaterThanOrEqual(AA_TEXT)
        // With `auto`, Chromium paints a Canvas box behind a button's text, hiding HighlightText.
        expect(selected.adjust).toBe('none')

        // Hovering repaints nothing: under `none` the author's own hover colours would show.
        await on(page).hover({ force: true })
        const hovered = await lookOf(on(page))
        expect({ fill: hovered.fill, text: hovered.text }).toEqual({
          fill: selected.fill,
          text: selected.text,
        })

        if (noFocus) return
        expect(selected.outlineWidth, 'at rest').toBe(0)
        await tabOnto(page, on(page))
        const focused = await lookOf(on(page))
        // Beside the box the outline has to stand out from the page, inside it from the fill.
        const behind = focused.outlineOffset < 0 ? focused.fill : await canvas(page)
        expectOutline(focused, behind, 'selected and focused')
      })
    }

    test('the calendar month list: the current month is filled', async ({ page }) => {
      await openStory(page, 'inputs-datepicker--calendar-selected', { background })
      await page.getByRole('button', { name: 'Choose the Month' }).click()
      const current = page.getByRole('button', { name: 'June', exact: true }).last()
      const other = page.getByRole('button', { name: 'July', exact: true })
      await expect(current).toHaveAttribute('aria-current', 'true')
      const selected = await lookOf(current)
      expect(contrast(selected.fill, (await lookOf(other)).fill)).toBeGreaterThanOrEqual(
        AA_NON_TEXT,
      )
      expect(contrast(selected.text, selected.fill)).toBeGreaterThanOrEqual(AA_TEXT)
      await tabOnto(page, current)
      const focused = await lookOf(current)
      expectOutline(focused, focused.fill, 'focused')
    })

    test('a calendar range: ends filled, days between banded, both unlike the rest', async ({
      page,
    }) => {
      await openStory(page, 'inputs-datepicker--calendar-selected-range', { background })
      const cell = (day: string): Locator =>
        page.getByRole('button', { name: new RegExp(`June ${day}`) }).locator('xpath=..')
      const shadow = (day: string): Promise<string> =>
        cell(day).evaluate((el) => getComputedStyle(el).boxShadow)
      const outside = await lookOf(cell('15th'))
      for (const end of ['9th', '12th']) {
        const look = await lookOf(cell(end))
        expect(contrast(look.fill, outside.fill), end).toBeGreaterThanOrEqual(AA_NON_TEXT)
        expect(contrast(look.text, look.fill), end).toBeGreaterThanOrEqual(AA_TEXT)
      }
      const middle = await lookOf(cell('10th'))
      expect(middle.fill).toEqual(outside.fill)
      expect(contrast(middle.text, middle.fill)).toBeGreaterThanOrEqual(AA_TEXT)
      expect(await shadow('10th')).toContain('inset')
      expect(await shadow('15th')).toBe('none')
    })

    test('Tabs underline: only the active tab has a bar', async ({ page }) => {
      await openStory(page, 'navigation-tabs--default', { background })
      const active = await pseudoFill(page.getByRole('tab', { name: 'Overview' }), '::after')
      const inactive = await pseudoFill(page.getByRole('tab', { name: 'Analytics' }), '::after')
      expect(contrast(active, await canvas(page))).toBeGreaterThanOrEqual(AA_NON_TEXT)
      expect(inactive).toEqual(await canvas(page))
    })

    test('a selected row keeps its line on a pinned first cell', async ({ page }) => {
      await openStory(page, 'data-datatable--pinned-in-card', { background })
      const row = page.locator('#storybook-root tbody tr').first()
      const checkbox = row.getByRole('checkbox')
      const cell = row.locator('td').first()
      expect((await lookOf(cell)).outlineWidth).toBe(0)
      await checkbox.click()
      await expect(page.locator('tr[data-state=selected]')).toHaveCount(1)
      const look = await lookOf(cell)
      expectOutline(look, look.fill, 'selected')
      // Drawn inside the cell, or the next cell would cover it.
      expect(look.outlineOffset).toBeLessThan(0)
    })

    test('a current ListRow has a line round the whole row, focus one round its main', async ({
      page,
    }) => {
      await openStory(page, 'display-listrow--current-row', { background })
      const rows = page.locator('[data-slot=list-row]')
      const current = rows.filter({ has: page.locator('[aria-current=true]') })
      const row = await lookOf(current)
      expectOutline(row, await canvas(page), 'current')
      expect((await lookOf(rows.last())).outlineWidth).toBe(0)

      await tabOnto(page, current.locator('[aria-current=true]'))
      const main = await lookOf(current.locator('[aria-current=true]'))
      expectOutline(main, await canvas(page), 'focused')
      expectOutline(await lookOf(current), await canvas(page), 'current and focused')
      expect(main.outlineOffset).toBeGreaterThan(row.outlineOffset)
    })

    test('a selected TableRow has a line round it', async ({ page }) => {
      await openStory(page, 'data-table--selected-row', { background })
      expectOutline(await lookOf(page.getByRole('row').nth(2)), await canvas(page), 'selected')
      expect((await lookOf(page.getByRole('row').nth(1))).outlineWidth).toBe(0)
    })

    test('a selected AgentNodeCard has a thicker border and the same size', async ({ page }) => {
      await openStory(page, 'display-agentnodecard--all-states', { background })
      const selected = page.getByRole('button', { name: /^selected/i })
      const plain = page.getByRole('button', { name: /^scout/ })
      expect((await lookOf(selected)).borderWidth).toBeGreaterThanOrEqual(
        (await lookOf(plain)).borderWidth + 2,
      )
      const forced = await selected.boundingBox()
      await page.emulateMedia({ forcedColors: 'none' })
      expect(await selected.boundingBox()).toEqual(forced)
    })

    test('a selected AgentNodeRing has a line round its disc', async ({ page }) => {
      const ring = (): Promise<{ readonly width: number; readonly content: string }> =>
        page.locator('[data-slot=ring]').evaluate((el) => {
          const cs = getComputedStyle(el, '::after')
          return { width: parseFloat(cs.borderTopWidth), content: cs.content }
        })
      await openStory(page, 'display-agentnodering--default-selected', { background })
      expect(await ring()).toEqual({ width: 2, content: '""' })
      await openStory(page, 'display-agentnodering--default', { background })
      expect((await ring()).content).toBe('none')
    })

    test('a selected MonthCalendarView event has a line round it, focused or not', async ({
      page,
    }) => {
      await openStory(page, 'data-monthcalendarview--with-selection', { background })
      const pills = page.locator('[role=gridcell] button')
      const selected = pills.filter({ hasText: 'Team standup' })
      const plain = pills.filter({ hasText: 'Dentist' })
      const look = await lookOf(selected)
      expectOutline(look, await canvas(page), 'selected')
      expect((await lookOf(plain)).outlineWidth).toBe(0)

      const size = await selected.boundingBox()
      await tabOnto(page, selected)
      const focused = await lookOf(selected)
      expectOutline(focused, await canvas(page), 'selected and focused')
      expect(focused.outlineOffset).toBe(look.outlineOffset)
      expect(focused.borderWidth).toBeGreaterThan(look.borderWidth)
      expect(await selected.boundingBox()).toEqual(size)
    })

    for (const { name, story } of [
      { name: 'ColorSwatchPicker', story: 'primitives-colorswatchpicker--default' },
      { name: 'event create form', story: 'data-weekcalendarview--create-request-reopen' },
    ]) {
      test(`${name}: swatches keep their colours; selected and focused read apart`, async ({
        page,
      }) => {
        await openStory(page, story, { background })
        const swatches = page.getByRole('button', { name: /^Color: / })
        await expect(swatches.first()).toBeVisible()
        const fills = await swatches.evaluateAll((els) =>
          els.map((el) => getComputedStyle(el).backgroundColor),
        )
        expect(new Set(fills).size).toBe(fills.length)

        const shadow = (el: Locator): Promise<string> =>
          el.evaluate((node) => getComputedStyle(node).boxShadow)
        const ringed = /\b3px\b/
        const selected = page.locator('button[aria-label^="Color: "][aria-pressed=true]')
        const plain = page.locator('button[aria-label^="Color: "][aria-pressed=false]').first()
        expect(await shadow(selected)).toMatch(ringed)
        expect(await shadow(plain)).not.toMatch(ringed)

        await tabOnto(page, plain)
        const focused = await lookOf(plain)
        expectOutline(focused, await canvas(page), 'focused')
        expect(await shadow(plain), 'focus is not the selected ring').not.toMatch(ringed)
        await tabOnto(page, selected)
        // Outside the ring's outer edge, 3px out.
        expect((await lookOf(selected)).outlineOffset).toBeGreaterThan(3)
        expect(await shadow(selected)).toMatch(ringed)
      })
    }

    test('a Switch shows its thumb, and its track only when on', async ({ page }) => {
      const parts = async (): Promise<{ readonly track: Rgb; readonly thumb: Rgb }> => {
        const track = page.getByRole('switch')
        return {
          track: (await paintOf(track)).fill,
          thumb: (await paintOf(track.locator('> span'))).fill,
        }
      }
      await openStory(page, 'inputs-switch--default', { background })
      const off = await parts()
      expect(contrast(off.thumb, off.track)).toBeGreaterThanOrEqual(AA_NON_TEXT)
      await openStory(page, 'inputs-switch--checked', { background })
      const on = await parts()
      expect(contrast(on.thumb, on.track)).toBeGreaterThanOrEqual(AA_NON_TEXT)
      expect(contrast(on.track, off.track)).toBeGreaterThanOrEqual(AA_NON_TEXT)
    })

    for (const { name, story, track, bar } of [
      {
        name: 'Slider',
        story: 'inputs-slider--default',
        track: (p: Page) => p.locator('span:has(> [role=slider]) >> xpath=preceding-sibling::span'),
        bar: (p: Page) =>
          p.locator('span:has(> [role=slider]) >> xpath=preceding-sibling::span/span'),
      },
      {
        name: 'Progress',
        story: 'feedback-progress--large',
        track: (p: Page) => p.getByRole('progressbar'),
        bar: (p: Page) => p.locator('[data-radix-progress-indicator]'),
      },
    ]) {
      test(`${name}: the track has an edge and the filled part a fill`, async ({ page }) => {
        await openStory(page, story, { background })
        const edge = await lookOf(track(page))
        expect(edge.outlineWidth).toBeGreaterThanOrEqual(1)
        const page_ = await canvas(page)
        expect(contrast(edge.outline, page_)).toBeGreaterThanOrEqual(AA_NON_TEXT)
        expect(contrast((await paintOf(bar(page))).fill, edge.fill)).toBeGreaterThanOrEqual(
          AA_NON_TEXT,
        )
      })
    }
  })
}
