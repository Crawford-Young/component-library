import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * #445: at a 390px phone neither side of a narrow trigger has room for a popover, so it opens
 * below (or above) it (#206). A middle-day strip chip, and the #430 "N events continue" strip,
 * run the whole grid: in a window taller than the viewport neither below nor above has room
 * either. The popover must still open inside the viewport with room to use, wherever the page
 * is scrolled to. Real layout only: happy-dom has no geometry.
 */

const PHONE = { width: 390, height: 844 } as const
/** The least room, px, a popover keeps to be usable: a heading and a few rows. */
const MIN_USABLE_PX = 120
/** The least listed events the #430 list shows whole without scrolling it. */
const MIN_VISIBLE_ITEMS = 3

const WINDOWS = [
  { label: 'default window (8, 14h)', args: 'hourCount:14', scrolls: [0, 150, 400] },
  { label: 'full day', args: 'hourStart:0;hourCount:24', scrolls: [0, 500, 1000] },
] as const

const TRIGGERS = [
  {
    label: 'a middle-day strip chip popover',
    story: 'data-weekcalendarview--multi-day-continuation-narrow',
    dialog: 'Conference',
    listed: false,
    trigger: (page: Page): Locator =>
      page
        .locator('[data-chip-layer] button')
        .filter({ hasText: /^Conference/ })
        .filter({ hasText: 'continues all day' })
        .first(),
  },
  {
    label: 'the #430 continuation list',
    story: 'data-weekcalendarview--multi-day-continuation-many',
    dialog: 'Tuesday 5, continuing all day',
    listed: true,
    trigger: (page: Page): Locator =>
      page.getByRole('button', { name: /^5 events continue on Tuesday 5/ }),
  },
] as const

test.use({ timezoneId: 'America/New_York', viewport: PHONE })

interface Opened {
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
  readonly height: number
  /** Radix's `--radix-popover-content-available-height`: the room the popover is given. */
  readonly available: number
  /** The content's own height: under the room, the popover shows it whole. */
  readonly scrollHeight: number
  readonly side: string | null
  readonly vw: number
  readonly vh: number
  /** Listed rows drawn whole inside both the dialog and the viewport. */
  readonly visibleItems: number
}

async function openAt(page: Page, trigger: Locator, dialog: string): Promise<Opened> {
  const box = (await trigger.boundingBox())!
  // Press the part of the trigger inside the viewport, mid way down it.
  const top = Math.max(box.y, 0)
  const bottom = Math.min(box.y + box.height, PHONE.height)
  await page.mouse.click(box.x + box.width / 2, (top + bottom) / 2)
  const d = page.getByRole('dialog', { name: dialog })
  await expect(d).toHaveAttribute('data-state', 'open')
  // Let Radix's positioning settle (it measures after mount) before reading the rect.
  await d.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
  return d.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const visibleItems = [...el.querySelectorAll('li')].filter((li) => {
      const b = li.getBoundingClientRect()
      return b.top >= Math.max(r.top, 0) && b.bottom <= Math.min(r.bottom, window.innerHeight)
    }).length
    return {
      top: r.top,
      bottom: r.bottom,
      left: r.left,
      right: r.right,
      height: r.height,
      available: parseFloat(
        getComputedStyle(el).getPropertyValue('--radix-popover-content-available-height'),
      ),
      scrollHeight: el.scrollHeight,
      side: el.getAttribute('data-side'),
      vw: window.innerWidth,
      vh: window.innerHeight,
      visibleItems,
    }
  })
}

for (const w of WINDOWS) {
  for (const t of TRIGGERS) {
    for (const scroll of w.scrolls) {
      test(`390px, ${w.label}, scrolled ${scroll}px: ${t.label} opens on screen`, async ({
        page,
      }) => {
        await page.goto(
          `/iframe.html?id=${t.story}&viewMode=story&globals=backgrounds.value:!hex(09090b)&args=${w.args}`,
        )
        await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
        await page.evaluate((y) => window.scrollTo(0, y), scroll)
        const o = await openAt(page, t.trigger(page), t.dialog)
        const at = JSON.stringify(o)
        expect(o.top, at).toBeGreaterThanOrEqual(0)
        expect(o.bottom, at).toBeLessThanOrEqual(o.vh)
        expect(o.left, at).toBeGreaterThanOrEqual(0)
        expect(o.right, at).toBeLessThanOrEqual(o.vw)
        expect(o.available, at).toBeGreaterThanOrEqual(MIN_USABLE_PX)
        expect(o.height, at).toBeGreaterThanOrEqual(Math.min(o.scrollHeight, MIN_USABLE_PX))
        if (t.listed) expect(o.visibleItems, at).toBeGreaterThanOrEqual(MIN_VISIBLE_ITEMS)
      })
    }
  }
}

/*
 * #449: the list's sides had the least room (160px) but not its own height (about 176px for five
 * events), so it flipped above a strip from under the day headers, over them, showing four. Where
 * no side holds it whole, opening over the strip's visible part does.
 */
const LISTED = 5
const FIT_CASES = [
  { label: 'the default window (8, 14h)', args: '&args=hourCount:14' },
  { label: "the story's fixed window (8, 10h)", args: '' },
] as const

for (const c of FIT_CASES) {
  test(`390x844, ${c.label}, not scrolled: the 5-item continuation list shows every item (#449)`, async ({
    page,
  }) => {
    const t = TRIGGERS[1]
    await page.goto(
      `/iframe.html?id=${t.story}&viewMode=story&globals=backgrounds.value:!hex(09090b)${c.args}`,
    )
    await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
    const o = await openAt(page, t.trigger(page), t.dialog)
    const at = JSON.stringify(o)
    expect(o.vh, at).toBe(PHONE.height)
    expect(o.top, at).toBeGreaterThanOrEqual(0)
    expect(o.bottom, at).toBeLessThanOrEqual(o.vh)
    expect(o.visibleItems, at).toBe(LISTED)
    // Whole: the list is as tall as its content, so it never scrolls.
    expect(o.height, at).toBeGreaterThanOrEqual(o.scrollHeight)
  })
}
