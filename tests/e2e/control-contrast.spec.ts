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
          if (!name.endsWith('outline')) expect(fill, name).not.toEqual(resting)
        }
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
const HOVERED: readonly Omit<Control, 'name'>[] = [
  { id: 'inputs-button--default', find: (page) => page.getByRole('button') },
  { id: 'inputs-button--secondary', find: (page) => page.getByRole('button') },
  { id: 'display-badge--all-variants', find: (page) => page.locator('#storybook-root div > div') },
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
const FINGER = 44
/** The height a control answers for alone, however close the next row is: the rows' spacing. */
const OWN_BAND = 24
/** Keeps the sampled points inside an area rather than on its edge. */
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

/** Points of a `width` by `height` area centred on `control` whose tap goes elsewhere. */
function missed(control: Locator, width: number, height: number): Promise<string[]> {
  return control.evaluate(
    (node, { reachX, reachY }) => {
      const rect = node.getBoundingClientRect()
      const x = rect.left + rect.width / 2
      const y = rect.top + rect.height / 2
      const steps = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]
      return steps.flatMap((dy) =>
        steps.flatMap((dx) => {
          const hit = document.elementFromPoint(x + dx * reachX, y + dy * reachY)
          return hit && node.contains(hit)
            ? []
            : [`${dx * reachX},${dy * reachY} -> ${hit?.id || hit?.tagName}`]
        }),
      )
    },
    { reachX: width / 2 - EDGE, reachY: height / 2 - EDGE },
  )
}

async function boxOf(control: Locator): Promise<{ x: number; y: number; w: number; h: number }> {
  const box = await control.boundingBox()
  if (!box) throw new Error('control has no box')
  return { x: box.x, y: box.y, w: box.width, h: box.height }
}

test('Checkbox: a finger gets 44px around the same 16px box', async ({ browser, baseURL }) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, 'inputs-checkbox--with-label')
    const checkbox = page.getByRole('checkbox')
    expect(await missed(checkbox, FINGER, FINGER)).toEqual([])
    const { x, y, w, h } = await boxOf(checkbox)
    expect([w, h]).toEqual([DRAWN, DRAWN])
    await page.touchscreen.tap(x + w / 2 - FINGER / 2 + EDGE, y + h / 2 - FINGER / 2 + EDGE)
    await expect(checkbox).toBeChecked()
  })
})

test("Checkbox: a consumer's own position survives the finger's hit area", async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, 'inputs-checkbox--with-label')
    const position = (extra: string): Promise<string> =>
      page.getByRole('checkbox').evaluate((el, name) => {
        if (name) el.classList.add(name)
        return getComputedStyle(el).position
      }, extra)
    expect(await position('')).toBe('relative')
    expect(await position('absolute')).toBe('absolute')
  })
})

test('RadioGroup: stacked rows each keep their own band, 44px wide', async ({
  browser,
  baseURL,
}) => {
  await withFinger(browser, baseURL, async (page) => {
    await openStory(page, RADIOS)
    const radios = await page.getByRole('radio').all()
    expect(radios).toHaveLength(3)
    const boxes = await Promise.all(radios.map(boxOf))
    expect(boxes.map(({ w, h }) => [w, h])).toEqual(boxes.map(() => [DRAWN, DRAWN]))
    expect(boxes[1]!.y - boxes[0]!.y).toBe(OWN_BAND)
    for (const item of radios) expect(await missed(item, FINGER, OWN_BAND)).toEqual([])
    // The outer rows reach the full 22px on the side with no neighbour.
    const reach = FINGER / 2 - EDGE
    const ends = [
      { item: radios[0]!, at: boxes[0]!, dy: -reach },
      { item: radios[2]!, at: boxes[2]!, dy: reach },
    ]
    for (const { item, at, dy } of ends) {
      await page.touchscreen.tap(at.x + at.w / 2, at.y + at.h / 2 + dy)
      await expect(item).toBeChecked()
    }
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
