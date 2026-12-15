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
    // Retreat's Thursday strip: its Tuesday and Wednesday ones are summarized at 390px (#441).
    dialog: 'Retreat',
    listed: false,
    trigger: (page: Page): Locator =>
      page
        .locator('[data-chip-layer] button')
        .filter({ hasText: /^Retreat/ })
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

/*
 * #444: on a phone the list opened above a strip running the whole day column, about 135px tall,
 * so five listed events had to scroll. Each day's list in MultiDayContinuationManyDays (five on
 * Tue and Wed, four after), in the story's window and the default and full-day ones, wherever the
 * page is scrolled, shows at least four events whole without scrolling it.
 */
const MANY_DAYS = 'data-weekcalendarview--multi-day-continuation-many-days'
/** The least listed events a phone shows whole without scrolling the list. */
const PHONE_VISIBLE_ITEMS = 4
const MANY_DAYS_LISTS = [
  { day: 'Tuesday 5', n: 5 },
  { day: 'Wednesday 6', n: 5 },
  { day: 'Thursday 7', n: 4 },
  { day: 'Friday 8', n: 4 },
  { day: 'Saturday 9', n: 4 },
] as const
const PHONE_WINDOWS = [
  { label: "the story's window (8, 10h)", args: '', scrolls: [0, 150] },
  { label: 'the default window (8, 14h)', args: '&args=hourCount:14', scrolls: [0, 150, 400] },
  { label: 'full day', args: '&args=hourStart:0;hourCount:24', scrolls: [0, 500, 1000] },
] as const

for (const w of PHONE_WINDOWS) {
  for (const scroll of w.scrolls) {
    test(`390px, ${w.label}, scrolled ${scroll}px: each day's list shows ${PHONE_VISIBLE_ITEMS}+ events unscrolled (#444)`, async ({
      page,
    }) => {
      await page.goto(
        `/iframe.html?id=${MANY_DAYS}&viewMode=story&globals=backgrounds.value:!hex(09090b)${w.args}`,
      )
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      for (const l of MANY_DAYS_LISTS) {
        await page.evaluate((y) => window.scrollTo(0, y), scroll)
        const trigger = page.getByRole('button', { name: `${l.n} events continue on ${l.day}` })
        const dialog = `${l.day}, continuing all day`
        const o = await openAt(page, trigger, dialog)
        const list = page.getByRole('dialog', { name: dialog })
        const at = `${l.day} ${JSON.stringify(o)}`
        expect(o.top, at).toBeGreaterThanOrEqual(0)
        expect(o.bottom, at).toBeLessThanOrEqual(o.vh)
        expect(await list.evaluate((el) => el.scrollTop), at).toBe(0)
        expect(o.visibleItems, at).toBeGreaterThanOrEqual(Math.min(PHONE_VISIBLE_ITEMS, l.n))
        await page.keyboard.press('Escape')
        await expect(list).toBeHidden()
        // The close ends with focus back on the summary (Radix returns it on a timer, #440).
        await expect(trigger).toBeFocused()
      }
    })
  }
}

/*
 * #447: a consumer puts the calendar in a scroll frame shorter than the viewport (600px, under a
 * 160px header of its own, or at the top). Scrolled, a window-tall strip runs past both of the
 * frame's edges, so only the frame's height of it is visible. The popover opens next to that
 * visible part, inside the viewport: not over the consumer's header, nor beyond the frame.
 */
const FRAME_PX = 600
const FRAMES = [
  { label: 'at the top', headerPx: 0 },
  { label: 'under a 160px header', headerPx: 160 },
] as const
const FRAME_SCROLLS = [300, 700] as const

interface FramedOpen {
  readonly popover: {
    readonly top: number
    readonly bottom: number
    readonly left: number
    readonly right: number
  }
  readonly visible: { readonly top: number; readonly bottom: number }
  readonly trigger: { readonly top: number; readonly bottom: number }
  readonly vw: number
  readonly vh: number
}

for (const f of FRAMES) {
  for (const t of TRIGGERS) {
    for (const scroll of FRAME_SCROLLS) {
      test(`390px, full day in a ${FRAME_PX}px frame ${f.label}, scrolled ${scroll}px: ${t.label} opens next to the trigger's visible part (#447)`, async ({
        page,
      }) => {
        await page.goto(
          `/iframe.html?id=${t.story}&viewMode=story&globals=backgrounds.value:!hex(09090b)&args=hourStart:0;hourCount:24`,
        )
        await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
        // The consumer's frame: the story root, scrolling its own overflow.
        await page.evaluate(
          ([header, height, y]) => {
            const root = document.querySelector<HTMLElement>('#storybook-root')!
            Object.assign(root.style, {
              marginTop: `${header}px`,
              height: `${height}px`,
              overflowY: 'auto',
            })
            root.scrollTop = y
          },
          [f.headerPx, FRAME_PX, scroll] as const,
        )
        const trigger = t.trigger(page)
        const frameBox = (await page.locator('#storybook-root').boundingBox())!
        const box = (await trigger.boundingBox())!
        await page.mouse.click(
          box.x + box.width / 2,
          (Math.max(box.y, frameBox.y) + Math.min(box.y + box.height, frameBox.y + FRAME_PX)) / 2,
        )
        const d = page.getByRole('dialog', { name: t.dialog })
        await expect(d).toHaveAttribute('data-state', 'open')
        await d.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
        const o: FramedOpen = await d.evaluate((el) => {
          const p = el.getBoundingClientRect()
          const frame = document.querySelector('#storybook-root')!.getBoundingClientRect()
          const button = [...document.querySelectorAll<HTMLElement>('[data-chip-layer] button')]
            .filter((b) => b.getAttribute('aria-expanded') === 'true')
            .at(0)!
          const r = button.getBoundingClientRect()
          return {
            popover: { top: p.top, bottom: p.bottom, left: p.left, right: p.right },
            visible: {
              top: Math.max(r.top, frame.top, 0),
              bottom: Math.min(r.bottom, frame.bottom, window.innerHeight),
            },
            trigger: { top: r.top, bottom: r.bottom },
            vw: window.innerWidth,
            vh: window.innerHeight,
          }
        })
        const at = JSON.stringify(o)
        // A window-tall trigger: the frame clips it at both ends.
        expect(o.trigger.top, at).toBeLessThan(frameBox.y)
        expect(o.trigger.bottom, at).toBeGreaterThan(frameBox.y + FRAME_PX)
        expect(o.popover.top, at).toBeGreaterThanOrEqual(0)
        expect(o.popover.bottom, at).toBeLessThanOrEqual(o.vh)
        expect(o.popover.left, at).toBeGreaterThanOrEqual(0)
        expect(o.popover.right, at).toBeLessThanOrEqual(o.vw)
        // Next to the visible part: from its top edge, inside it.
        expect(o.popover.top, at).toBeGreaterThanOrEqual(o.visible.top - 1)
        expect(o.popover.top, at).toBeLessThan(o.visible.bottom)
      })
    }
  }
}

/*
 * #447: only an ancestor that clips the trigger counts. A box with overflow hidden does not clip a
 * fixed panel inside it (the panel's containing block is the viewport), nor an absolute panel
 * whose containing block is outside it; a `display: contents` wrapper has no box at all. Counted,
 * each left the trigger an empty visible part, and a short chip with room below opened its popover
 * over itself. The consumer's panel scrolls 60px, as a page might.
 */
const SHORT_CHIP = /^Team standup/
const PANEL_SCROLL_PX = 60
const NON_CLIPPING = [
  { label: 'a fixed panel inside a 40px overflow: hidden box', setup: 'fixed' },
  { label: 'an absolute panel whose overflow: hidden parent is not positioned', setup: 'absolute' },
  { label: 'a display: contents wrapper with overflow: hidden', setup: 'contents' },
] as const

for (const c of NON_CLIPPING) {
  test(`390px, a short chip in ${c.label}: its popover opens below it (#447)`, async ({ page }) => {
    await page.goto(
      `/iframe.html?id=data-weekcalendarview--default&viewMode=story&globals=backgrounds.value:!hex(09090b)`,
    )
    await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
    await page.evaluate(
      ([setup, scroll]) => {
        const root = document.querySelector<HTMLElement>('#storybook-root')!
        if (setup === 'contents') {
          const wrapper = document.createElement('div')
          Object.assign(wrapper.style, { display: 'contents', overflow: 'hidden' })
          root.before(wrapper)
          wrapper.append(root)
          window.scrollTo(0, scroll)
          return
        }
        const positioned = document.createElement('div')
        positioned.style.position = 'relative'
        const clip = document.createElement('div')
        Object.assign(clip.style, { overflow: 'hidden', height: '40px' })
        const panel = document.createElement('div')
        Object.assign(panel.style, {
          position: setup,
          top: '0',
          left: '0',
          right: '0',
          height: `${window.innerHeight}px`,
          overflowY: 'auto',
        })
        root.before(positioned)
        positioned.append(clip)
        clip.append(panel)
        panel.append(root)
        panel.scrollTop = scroll
      },
      [c.setup, PANEL_SCROLL_PX] as const,
    )
    const trigger = page.locator('[data-chip-layer] button').filter({ hasText: SHORT_CHIP }).first()
    const box = (await trigger.boundingBox())!
    expect(box.y, JSON.stringify(box)).toBeGreaterThanOrEqual(0)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    const d = page.getByRole('dialog').first()
    await expect(d).toHaveAttribute('data-state', 'open')
    await d.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
    const popover = await d.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return { top: r.top, bottom: r.bottom, side: el.getAttribute('data-side') }
    })
    const at = JSON.stringify({ trigger: [box.y, box.y + box.height], popover })
    // Below the whole chip, not pulled up over it.
    expect(popover.side, at).toBe('bottom')
    expect(popover.top, at).toBeGreaterThanOrEqual(box.y + box.height - 1)
    expect(popover.bottom, at).toBeLessThanOrEqual(PHONE.height)
  })
}

/*
 * #452: closing a popover hands focus back to its trigger. Radix does that with a plain `focus()`,
 * which scrolls a trigger the viewport cuts into view: Escape on a strip's popover moved the page
 * 147px. The page stays where it was, at the top or scrolled into a whole-day strip running past
 * both of the viewport's edges, and focus is back on the trigger.
 */
const CLOSE_CASES = [
  { label: WINDOWS[0].label, args: WINDOWS[0].args, scroll: 0 },
  { label: WINDOWS[1].label, args: WINDOWS[1].args, scroll: 0 },
  { label: WINDOWS[1].label, args: WINDOWS[1].args, scroll: 500 },
] as const

for (const c of CLOSE_CASES) {
  for (const t of TRIGGERS) {
    test(`390px, ${c.label}, scrolled ${c.scroll}px: Escape on ${t.label} keeps the page where it is (#452)`, async ({
      page,
    }) => {
      await page.goto(
        `/iframe.html?id=${t.story}&viewMode=story&globals=backgrounds.value:!hex(09090b)&args=${c.args}`,
      )
      await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
      await page.evaluate((y) => window.scrollTo(0, y), c.scroll)
      const trigger = t.trigger(page)
      const box = (await trigger.boundingBox())!
      // The viewport cuts the trigger: focusing it plainly scrolls it into view.
      expect(box.y < 0 || box.y + box.height > PHONE.height, JSON.stringify(box)).toBe(true)
      await openAt(page, trigger, t.dialog)
      const before = await page.evaluate(() => window.scrollY)
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: t.dialog })).toBeHidden()
      // Radix hands the focus back on a timer (#440): wait for it before reading the page.
      await expect(trigger).toBeFocused()
      expect(await page.evaluate(() => window.scrollY)).toBe(before)
    })
  }
}
