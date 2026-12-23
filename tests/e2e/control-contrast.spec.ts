import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test'
import { tabOnto } from './chip-focus-ring'
import { AA_NON_TEXT, AA_TEXT, contrast } from './contrast'
import { paintOf, type Rgb } from './paint'
import { openStory } from './story'

/*
 * What the design tokens come to on real form controls, in the default and CarsickYak themes: the
 * edge a control is recognised by (WCAG 1.4.11), the gap in its focus ring, its hover text, and
 * the area it answers to under a finger.
 */

const CARSICKYAK_CSS = 'src/styles/themes/carsickyak.css'
const CHECKBOX = 'inputs-checkbox--default'
const CHECKBOX_CHECKED = 'inputs-checkbox--checked'
const WITH_LABEL = 'inputs-checkbox--with-label'
const CHECKBOX_MIXED = 'inputs-checkbox--indeterminate'
const RADIOS = 'inputs-radiogroup--default'
const SWITCH = 'inputs-switch--default'
const SWITCH_ON = 'inputs-switch--checked'

interface Theme {
  readonly name: string
  readonly background: string
  readonly brand: boolean
  /** What `--background` comes to, so a case never passes in a theme that did not load. */
  readonly page: Rgb
}

const THEMES: readonly Theme[] = [
  { name: 'light', background: 'ffffff', brand: false, page: [255, 255, 255] },
  { name: 'dark', background: '09090b', brand: false, page: [9, 9, 11] },
  { name: 'carsickyak light', background: 'ffffff', brand: true, page: [243, 240, 233] },
  { name: 'carsickyak dark', background: '09090b', brand: true, page: [39, 40, 44] },
]

type Surface = '--background' | '--surface'

/** Opens a story in a theme, with the story root painted in one of the theme's own surfaces. */
async function openThemed(
  page: Page,
  id: string,
  { background, brand, page: ground }: Theme,
  surface: Surface = '--background',
): Promise<void> {
  await openStory(page, id, { background })
  if (brand) {
    await page.addStyleTag({ path: CARSICKYAK_CSS })
    await page.evaluate(() => document.documentElement.classList.add('theme-carsickyak'))
  }
  await paintRoot(page, '--background')
  expect((await paintOf(page.locator('#storybook-root'))).fill).toEqual(ground)
  await paintRoot(page, surface)
}

async function paintRoot(page: Page, surface: Surface): Promise<void> {
  await page.locator('#storybook-root').evaluate((root, token) => {
    root.style.backgroundColor = `rgb(var(${token}))`
  }, surface)
}

const byRole = (role: 'checkbox' | 'switch' | 'textbox' | 'combobox') => (page: Page) =>
  page.getByRole(role).first()
const radio = (checked: boolean) => (page: Page) => page.getByRole('radio', { checked }).first()

const dateTrigger = (page: Page) => page.locator('#storybook-root button').first()

interface Control {
  readonly name: string
  readonly id: string
  readonly find: (page: Page) => Locator
}

const EDGES: readonly Control[] = [
  { name: 'Checkbox', id: CHECKBOX, find: byRole('checkbox') },
  { name: 'Checkbox, checked', id: CHECKBOX_CHECKED, find: byRole('checkbox') },
  { name: 'Checkbox, indeterminate', id: CHECKBOX_MIXED, find: byRole('checkbox') },
  { name: 'RadioGroupItem', id: RADIOS, find: radio(false) },
  { name: 'RadioGroupItem, checked', id: RADIOS, find: radio(true) },
  { name: 'Switch, on', id: SWITCH_ON, find: byRole('switch') },
  { name: 'Input', id: 'inputs-input--default', find: byRole('textbox') },
  { name: 'Textarea', id: 'inputs-textarea--default', find: byRole('textbox') },
  { name: 'Select', id: 'inputs-select--default', find: byRole('combobox') },
  { name: 'DatePicker', id: 'inputs-datepicker--default', find: dateTrigger },
  { name: 'DateRangePicker', id: 'inputs-datepicker--range', find: dateTrigger },
  { name: 'ChoiceCard', id: 'inputs-choicecard--default', find: radio(false) },
  { name: 'ChoiceCard, chosen', id: 'inputs-choicecard--default', find: radio(true) },
]

for (const theme of THEMES) {
  test.describe(theme.name, () => {
    for (const { name, id, find } of EDGES) {
      test(`${name}: its border is 3:1 on the page and on a card`, async ({ page }) => {
        await openThemed(page, id, theme)
        const control = find(page)
        for (const surface of ['--background', '--surface'] as const) {
          await paintRoot(page, surface)
          const { border } = await paintOf(control)
          const { fill } = await paintOf(page.locator('#storybook-root'))
          expect(contrast(border, fill), `${name} on ${surface}`).toBeGreaterThanOrEqual(
            AA_NON_TEXT,
          )
        }
      })
    }

    test('Switch, off: its track is 3:1 on the page and on a card', async ({ page }) => {
      await openThemed(page, SWITCH, theme)
      for (const surface of ['--background', '--surface'] as const) {
        await paintRoot(page, surface)
        const track = await paintOf(page.getByRole('switch'))
        const { fill } = await paintOf(page.locator('#storybook-root'))
        expect(contrast(track.fill, fill), surface).toBeGreaterThanOrEqual(AA_NON_TEXT)
      }
    })

    test('Checkbox in a hovered table row on a card keeps a 3:1 border', async ({ page }) => {
      await openThemed(page, 'data-datatable--pinned-in-card', theme)
      const checkbox = page.getByRole('checkbox').first()
      const cell = page
        .getByRole('cell')
        .filter({ has: page.getByRole('checkbox') })
        .first()
      const resting = (await paintOf(cell)).fill
      await cell.hover()
      const { fill } = await paintOf(cell)
      expect(fill).not.toEqual(resting)
      expect(contrast((await paintOf(checkbox)).border, fill)).toBeGreaterThanOrEqual(AA_NON_TEXT)
    })

    test('Button and Badge: hovered text is 4.5:1 and the hover still shows', async ({ page }) => {
      for (const { id, find } of HOVERED) {
        await openThemed(page, id, theme)
        for (const target of await find(page).all()) {
          await page.mouse.move(0, 0)
          const resting = (await paintOf(target)).fill
          await target.hover()
          const { text, fill } = await paintOf(target)
          const name = `${id} ${await target.textContent()}`
          expect(contrast(text, fill), name).toBeGreaterThanOrEqual(AA_TEXT)
          expect(fill, name).not.toEqual(resting)
        }
      }
    })

    test('Badge: a plain label keeps its fill on hover', async ({ page }) => {
      await openThemed(page, 'display-badge--all-variants', theme)
      const badges = page.locator('#storybook-root div > div')
      await expect(badges).toHaveCount(SOLID_AND_OUTLINE_BADGES)
      for (const badge of await badges.all()) {
        await page.mouse.move(0, 0)
        const resting = (await paintOf(badge)).fill
        await badge.hover()
        expect((await paintOf(badge)).fill, `${await badge.textContent()}`).toEqual(resting)
      }
    })

    test('ActionConfirmCard: hovered Send is 4.5:1 and the hover still shows', async ({ page }) => {
      await openThemed(page, 'ui-actionconfirmcard--pending', theme)
      await page.getByRole('button', { name: 'Deny' }).click()
      const send = page.getByRole('button', { name: 'Send' })
      const resting = (await paintOf(send)).fill
      await send.hover()
      const { text, fill } = await paintOf(send)
      expect(contrast(text, fill)).toBeGreaterThanOrEqual(AA_TEXT)
      expect(fill).not.toEqual(resting)
    })

    test('Transcript: every note tone is 4.5:1 on the page and on a card', async ({ page }) => {
      await openThemed(page, 'display-transcript--note-tones', theme)
      const notes = page.locator('[data-tone] > div')
      await expect(notes).toHaveCount(NOTE_TONES)
      for (const surface of ['--background', '--surface'] as const) {
        await paintRoot(page, surface)
        for (const note of await notes.all()) {
          const { text, fill } = await paintOf(note)
          expect(
            contrast(text, fill),
            `${await note.textContent()} on ${surface}`,
          ).toBeGreaterThanOrEqual(AA_TEXT)
        }
      }
    })
  })
}

const NOTE_TONES = 5
const SOLID_AND_OUTLINE_BADGES = 6
const HOVERED: readonly Omit<Control, 'name'>[] = [
  { id: 'inputs-button--default', find: (page) => page.getByRole('button') },
  { id: 'inputs-button--secondary', find: (page) => page.getByRole('button') },
  {
    id: 'display-badge--links-and-buttons',
    find: (page) => page.locator('#storybook-root div > *'),
  },
]

const RINGED: readonly Control[] = [
  { name: 'Checkbox', id: CHECKBOX, find: byRole('checkbox') },
  { name: 'RadioGroupItem', id: RADIOS, find: radio(true) },
  { name: 'Switch', id: SWITCH, find: byRole('switch') },
  { name: 'Select', id: 'inputs-select--default', find: byRole('combobox') },
  {
    name: 'PaginationLink',
    id: 'navigation-pagination--many-pages',
    find: (page) => page.locator('nav a:not([aria-current])').first(),
  },
  {
    name: 'ColorSwatchPicker',
    id: 'primitives-colorswatchpicker--default',
    find: (page) => page.locator('button[aria-pressed="false"]').first(),
  },
  {
    name: 'Badge',
    id: 'display-listrow--chip-popover-list-closed',
    find: (page) => page.getByRole('button', { name: /need you/ }),
  },
  {
    name: 'Accordion',
    id: 'disclosure-accordion--default',
    find: (page) => page.locator('#storybook-root button').first(),
  },
  {
    name: 'ChatFab',
    id: 'overlays-chatfab--default',
    find: (page) => page.locator('#storybook-root button').first(),
  },
  {
    name: 'HeroCard',
    id: 'display-herocard--plan-your-week',
    find: (page) => page.getByRole('button'),
  },
]

/** The colour of the gap between a control and its ring: the first shadow Tailwind's ring draws. */
async function ringGap(control: Locator): Promise<Rgb> {
  // Waits out a colour or shadow fade first.
  await paintOf(control)
  const shadow = await control.evaluate((el) => getComputedStyle(el).boxShadow)
  // Layers with no spread come first when a shadow class or none is set; the gap is the first drawn.
  const gap = /rgb\((\d+), (\d+), (\d+)\) 0px 0px 0px [1-9]\d*px/.exec(shadow)
  if (!gap) throw new Error(`no ring gap in "${shadow}"`)
  return [Number(gap[1]), Number(gap[2]), Number(gap[3])]
}

// Not plain light: its page is white, the colour Tailwind gives a gap nobody set.
for (const theme of THEMES.slice(1)) {
  for (const { name, id, find } of RINGED) {
    test(`${name}: the gap in its focus ring is the page colour (${theme.name})`, async ({
      page,
    }) => {
      await openThemed(page, id, theme)
      const control = find(page)
      await tabOnto(page, control)
      expect(await ringGap(control)).toEqual((await paintOf(page.locator('#storybook-root'))).fill)
    })
  }

  test(`ColorSwatchPicker: so is the gap around the chosen swatch (${theme.name})`, async ({
    page,
  }) => {
    await openThemed(page, 'primitives-colorswatchpicker--default', theme)
    expect(await ringGap(page.locator('button[aria-pressed="true"]'))).toEqual(
      (await paintOf(page.locator('#storybook-root'))).fill,
    )
  })
}

/* ------------------------------------------------------- hit areas under a finger */

const DRAWN = 16
/** How far past the drawn box a finger may land: less above, where the row before keeps its taps. */
const REACH = { side: 7, above: 4, below: 14 } as const
/** The space `gap-2` leaves beside a control, and `mt-2` above the next line. */
const GAP = 8
/** The rows' spacing in a RadioGroup. */
const PITCH = 24
/** Keeps a tapped point inside an area rather than on its edge. */
const EDGE = 1

async function withFinger(
  browser: Browser,
  baseURL: string | undefined,
  run: (page: Page) => Promise<void>,
): Promise<void> {
  const { defaultBrowserType: _browserType, ...phone } = devices['Pixel 7']
  const context = await browser.newContext({ ...phone, baseURL, reducedMotion: 'reduce' })
  const page = await context.newPage()
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
  await run(page)
  await context.close()
}

interface Reach {
  readonly side: number
  readonly above: number
  readonly below: number
}

/** Points of `control`'s box grown by `reach` whose tap goes elsewhere. */
function missed(control: Locator, reach: Reach): Promise<string[]> {
  return control.evaluate(
    (node, { side, above, below, edge }) => {
      const rect = node.getBoundingClientRect()
      const [left, right] = [rect.left - side + edge, rect.right + side - edge]
      const [top, bottom] = [rect.top - above + edge, rect.bottom + below - edge]
      const steps = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1]
      return steps.flatMap((dy) =>
        steps.flatMap((dx) => {
          const x = left + dx * (right - left)
          const y = top + dy * (bottom - top)
          const hit = document.elementFromPoint(x, y)
          return hit && node.contains(hit)
            ? []
            : [`${x - rect.left},${y - rect.top} -> ${hit?.id || hit?.tagName}`]
        }),
      )
    },
    { ...reach, edge: EDGE },
  )
}

/** How many points of `target`, 1px apart, give their tap to `control`. */
async function taken(target: Locator, control: Locator): Promise<number> {
  const owner = await control.elementHandle()
  return target.evaluate((node, box) => {
    const { left, right, top, bottom } = node.getBoundingClientRect()
    let count = 0
    for (let x = left + 0.5; x < right; x++) {
      for (let y = top + 0.5; y < bottom; y++) {
        if (box!.contains(document.elementFromPoint(x, y))) count++
      }
    }
    return count
  }, owner)
}

async function boxOf(control: Locator): Promise<{ x: number; y: number; w: number; h: number }> {
  const box = await control.boundingBox()
  if (!box) throw new Error('control has no box')
  return { x: box.x, y: box.y, w: box.width, h: box.height }
}

test('Checkbox: a finger may land 7px beside, 4px above or 14px below the same 16px box', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, WITH_LABEL)
    const checkbox = page.getByRole('checkbox')
    expect(await missed(checkbox, REACH)).toEqual([])
    const { x, y, w, h } = await boxOf(checkbox)
    expect([w, h]).toEqual([DRAWN, DRAWN])
    await page.touchscreen.tap(x - REACH.side + EDGE, y + h + REACH.below - EDGE)
    await expect(checkbox).toBeChecked()
    await page.touchscreen.tap(x + w + REACH.side - EDGE, y - REACH.above + EDGE)
    await expect(checkbox).not.toBeChecked()
  })
})

test('RadioGroup: stacked rows each keep their own 24px band', async ({ browser, baseURL }) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, RADIOS)
    const radios = await page.getByRole('radio').all()
    expect(radios).toHaveLength(3)
    const boxes = await Promise.all(radios.map(boxOf))
    expect(boxes.map(({ w, h }) => [w, h])).toEqual(boxes.map(() => [DRAWN, DRAWN]))
    expect(boxes[1]!.y - boxes[0]!.y).toBe(PITCH)
    const half = (PITCH - DRAWN) / 2
    for (const item of radios) {
      expect(await missed(item, { side: REACH.side, above: half, below: half })).toEqual([])
    }
    for (const [i, { x, y, h }] of boxes.entries()) {
      // 2px in: a tap lands on a whole pixel, and these rows sit on half ones.
      for (const tapY of [y - half + 2 * EDGE, y + h + half - 2 * EDGE]) {
        await page.touchscreen.tap(x, tapY)
        await expect(radios[i]!).toBeChecked()
      }
    }
    // Nothing follows the last row, so it answers to the full reach below.
    await page.touchscreen.tap(boxes[0]!.x, boxes[0]!.y)
    await page.touchscreen.tap(boxes[2]!.x, boxes[2]!.y + DRAWN + REACH.below - EDGE)
    await expect(radios[2]!).toBeChecked()
  })
})

test('Checkbox: what sits 8px away on any side keeps all its taps', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, WITH_LABEL)
    await page.locator('#storybook-root > div').evaluate((row: HTMLElement, gap) => {
      const box = row.querySelector('[role="checkbox"]')!
      const make = (tag: string, name: string): HTMLElement => {
        const el = document.createElement(tag)
        el.dataset['near'] = name
        el.textContent = name
        return el
      }
      const line = document.createElement('div')
      line.style.cssText = `display:flex;align-items:center;gap:${gap}px`
      const input = make('input', 'right')
      input.style.cssText = 'width:120px;height:40px'
      line.append(make('button', 'left'), box, input)
      const column = document.createElement('div')
      column.style.cssText = `display:grid;justify-items:start;gap:${gap}px`
      const other = box.cloneNode(true) as HTMLElement
      other.id = 'stacked'
      const link = (name: string): HTMLElement => {
        const el = make('a', name)
        el.setAttribute('href', '#')
        return el
      }
      column.append(link('above'), other, link('below'))
      row.removeAttribute('class')
      row.replaceChildren(line, column)
    }, GAP)
    const [beside, stacked] = [page.getByRole('checkbox').first(), page.locator('#stacked')]
    for (const [name, control] of [
      ['left', beside],
      ['right', beside],
      ['above', stacked],
      ['below', stacked],
    ] as const) {
      expect(await taken(page.locator(`[data-near="${name}"]`), control), name).toBe(0)
    }
    const input = page.locator('[data-near="right"]')
    const { x, y, h } = await boxOf(input)
    await page.touchscreen.tap(x + EDGE, y + h / 2)
    await expect(input).toBeFocused()
    await expect(beside).not.toBeChecked()
  })
})

test('RadioGroup: side by side at gap-2, a label keeps its taps from the next radio', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, RADIOS)
    const group = page.getByRole('radiogroup')
    await group.evaluate((el, gap) => {
      el.style.cssText = `display:flex;gap:${gap}px`
    }, GAP)
    const label = group.locator('label').first()
    expect(await taken(label, page.getByRole('radio').nth(1))).toBe(0)
    const { x, y, w, h } = await boxOf(label)
    await page.touchscreen.tap(x + w - EDGE, y + h / 2)
    await expect(page.getByRole('radio').first()).toBeChecked()
  })
})

const BAR = 56
const FRAME = 240

for (const edge of ['top', 'bottom'] as const) {
  for (const [name, id, role] of [
    ['Checkbox', CHECKBOX_CHECKED, 'checkbox'],
    ['RadioGroupItem', RADIOS, 'radio'],
  ] as const) {
    const bar = edge === 'top' ? 'header' : 'footer'
    test(`${name}: under a sticky ${bar} with no z-index it is hidden and takes no taps`, async ({
      browser,
      baseURL,
    }) => {
      await withFinger(browser, baseURL, async (page) => {
        await openStory(page, id, { background: 'ffffff' })
        const control =
          role === 'radio' ? page.getByRole('radio', { checked: true }) : page.getByRole(role)
        const state = await control.getAttribute('data-state')
        await control.evaluate(
          (el, { edge, bar, frame }) => {
            const root = document.querySelector('#storybook-root')!
            const scroller = document.createElement('div')
            scroller.style.cssText = `width:320px;height:${frame}px;overflow:auto`
            const sticky = document.createElement('div')
            sticky.style.cssText = `position:sticky;${edge}:0;background:#ddd`
            const save = document.createElement('button')
            save.textContent = 'Save'
            save.style.cssText = `display:block;width:100%;height:${bar}px`
            save.onclick = () => {
              save.dataset['taps'] = String(Number(save.dataset['taps'] ?? 0) + 1)
            }
            sticky.append(save)
            const body = document.createElement('div')
            body.style.cssText = 'padding:400px 0 400px 40px'
            body.append(...root.childNodes)
            scroller.append(...(edge === 'top' ? [sticky, body] : [body, sticky]))
            root.append(scroller)
            const middle = (node: Element): number => {
              const { top, height } = node.getBoundingClientRect()
              return top + height / 2
            }
            scroller.scrollTop += middle(el) - middle(save)
          },
          { edge, bar: BAR, frame: FRAME },
        )
        const save = page.getByRole('button', { name: 'Save' })
        const [at, under] = [await boxOf(control), await boxOf(save)]
        expect(at.y + at.h / 2).toBeCloseTo(under.y + under.h / 2, 0)
        const { x, y, w, h } = at
        const points = [
          [x + w / 2, y + h / 2],
          [x - REACH.side + EDGE, y + h / 2],
          [x + w / 2, y + h + REACH.below - EDGE],
        ] as const
        for (const [i, [tapX, tapY]] of points.entries()) {
          await page.touchscreen.tap(tapX, tapY)
          await expect(save).toHaveAttribute('data-taps', String(i + 1))
        }
        await expect(control).toHaveAttribute('data-state', state!)
        // The bar looks the same with the control under it as with none.
        const clip = { x: under.x, y: under.y, width: under.w, height: under.h }
        const covered = await page.screenshot({ clip })
        await control.evaluate((el) => {
          el.style.visibility = 'hidden'
        })
        expect(covered.equals(await page.screenshot({ clip }))).toBe(true)
      })
    })
  }
}

test('Checkbox and RadioGroupItem: the mark is centred in the box, finger or mouse', async ({
  page,
  browser,
  baseURL,
}) => {
  const check = async (on: Page): Promise<void> => {
    for (const [id, find, size] of [
      [CHECKBOX_CHECKED, byRole('checkbox'), 12],
      [CHECKBOX_MIXED, byRole('checkbox'), 12],
      [RADIOS, radio(true), 8],
    ] as const) {
      await openStory(on, id)
      const box = await boxOf(find(on))
      const mark = await boxOf(find(on).locator('svg:visible'))
      const inset = (DRAWN - size) / 2
      expect([mark.x - box.x, mark.y - box.y, mark.w, mark.h], id).toEqual([
        inset,
        inset,
        size,
        size,
      ])
    }
  }
  await check(page)
  await withFinger(browser, baseURL, check)
})

test('Checkbox: a scroll container padded by its reach does not scroll', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, WITH_LABEL)
    const overflow = await page.getByRole('checkbox').evaluate((box, { side, above, below }) => {
      const frame = document.createElement('div')
      frame.style.cssText = `display:inline-flex;overflow:auto;padding:${above}px ${side}px ${below}px`
      box.replaceWith(frame)
      frame.append(box)
      return [frame.scrollWidth - frame.clientWidth, frame.scrollHeight - frame.clientHeight]
    }, REACH)
    expect(overflow).toEqual([0, 0])
  })
})

test('DataTable: a checkbox scrolled under the pinned column takes none of its taps', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, 'data-datatable--pinned-in-card')
    const hits = await page
      .locator('#storybook-root tbody tr')
      .first()
      .evaluate((row) => {
        const [pinned, next] = row.querySelectorAll('td')
        const box = row.querySelector<HTMLElement>('[role="checkbox"]')!
        // No story has a checkbox outside the pinned column, so this one moves over.
        next!.prepend(box)
        const at = (el: Element): DOMRect => el.getBoundingClientRect()
        const frame = row.closest('table')!.parentElement!
        const middle = at(box).left + at(box).width / 2
        frame.scrollLeft = middle - at(pinned!).right + 8
        const centre = at(box).left + at(box).width / 2
        const y = at(box).top + at(box).height / 2
        const right = at(pinned!).right
        return {
          underBy: right - centre,
          reachesOut: box.contains(document.elementFromPoint(right + 2, y)),
          taken: [1, 4, 8, 12, 20].filter((dx) =>
            box.contains(document.elementFromPoint(right - dx, y)),
          ),
        }
      })
    // The checkbox really is under the column, with its hit area live beside it.
    expect(hits.underBy).toBeCloseTo(8, 0)
    expect(hits.reachesOut).toBe(true)
    expect(hits.taken).toEqual([])
  })
})

test('Checkbox and RadioGroupItem: a mouse gets the drawn control only', async ({ page }) => {
  for (const [id, role] of [
    [CHECKBOX, 'checkbox'],
    [RADIOS, 'radio'],
  ] as const) {
    await openStory(page, id)
    const control = page.getByRole(role).first()
    const { w, h } = await boxOf(control)
    expect([w, h]).toEqual([DRAWN, DRAWN])
    const outside = await control.evaluate((node) => {
      const { left, top } = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(left - 2, top + 2))
    })
    expect(outside).toBe(false)
  }
})
