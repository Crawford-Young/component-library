import { expect, test, type Locator, type Page } from '@playwright/test'
import { AA_TEXT, contrast } from './contrast'
import { axeWithTargetSize, expectTargetSizeMeasured } from './target-size'
import { openStory } from './story'

// #222: calendar findings from a consumer's axe 4.14 / Lighthouse run. axe ships `target-size`
// (WCAG 2.5.8) disabled, so these sweeps turn it on. Sizes are read back off real layout:
// happy-dom has none.
const QUICK_ACTIONS = 'data-weekcalendarview--quick-actions'
const TIME_INPUT_MD = 'ui-timeinput--form-size'
// Wednesday 11:30 in the pinned America/New_York zone: inside the story week and its 8-22 window,
// so the current-time line and its gutter label render.
const NOW = new Date('2026-05-06T15:30:00Z')
const MIN_TARGET_PX = 24
const ICON_PX = 12
// The chip's 8px corner radius (overflow-hidden) clips a ~14px² sliver off the last box's outer
// corner; probing 3px in stays inside that arc and still catches any real loss of hit area.
const HIT_PROBE_INSET_PX = 3

const themes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

async function showStory(page: Page, id: string, hex: string, isDark: boolean): Promise<void> {
  await page.clock.setFixedTime(NOW)
  await openStory(page, id, { background: hex })
  // Assert the theme actually applied before trusting any result.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

interface TargetBox {
  readonly name: string
  readonly width: number
  readonly height: number
  readonly iconWidth: number
  readonly iconHeight: number
  /**
   * Whether a hit test near each corner (HIT_PROBE_INSET_PX in) and at the centre lands on the
   * button itself.
   */
  readonly hitsEverywhere: boolean
}

/** Reads each button's real box, its icon's box, and whether the whole box takes the click. */
async function measureButtons(buttons: Locator): Promise<TargetBox[]> {
  return buttons.evaluateAll(
    (els, INSET) =>
      els.map((el) => {
        const r = el.getBoundingClientRect()
        // Text-glyph buttons (the steppers) have no icon element.
        const icon = el.firstElementChild?.getBoundingClientRect() ?? { width: 0, height: 0 }
        const points = [
          [r.left + INSET, r.top + INSET],
          [r.right - INSET, r.top + INSET],
          [r.left + INSET, r.bottom - INSET],
          [r.right - INSET, r.bottom - INSET],
          [r.left + r.width / 2, r.top + r.height / 2],
        ] as const
        return {
          name: el.getAttribute('aria-label') ?? el.textContent ?? '',
          width: r.width,
          height: r.height,
          iconWidth: icon.width,
          iconHeight: icon.height,
          hitsEverywhere: points.every(([x, y]) => {
            const hit = document.elementFromPoint(x, y)
            return hit !== null && el.contains(hit)
          }),
        }
      }),
    HIT_PROBE_INSET_PX,
  )
}

for (const { theme, hex, isDark } of themes) {
  test.describe(`calendar a11y #222 (${theme})`, () => {
    test('WeekCalendarView QuickActions has no axe violations, target-size on', async ({
      page,
    }) => {
      await showStory(page, QUICK_ACTIONS, hex, isDark)
      await expect(page.getByTestId('time-gutter-label')).toBeVisible()

      const idle = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(idle.violations).toEqual([])
      expectTargetSizeMeasured(idle)

      // Hover reveals quick edit / delete; sweep again with all four buttons showing.
      await page.getByRole('button', { name: /^Morning run/ }).hover()
      await expect(page.getByRole('button', { name: 'Quick edit' }).first()).toHaveCSS(
        'opacity',
        '1',
      )
      const hovered = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(hovered.violations).toEqual([])
      expectTargetSizeMeasured(hovered)
    })

    test('chip cluster buttons are 24px targets around 12px icons', async ({ page }) => {
      await showStory(page, QUICK_ACTIONS, hex, isDark)
      const chip = page.getByRole('button', { name: /^Morning run/ })
      await chip.hover()
      await expect(page.getByRole('button', { name: 'Quick edit' }).first()).toHaveCSS(
        'opacity',
        '1',
      )
      // The cluster is the trigger's sibling inside the chip root.
      const boxes = await measureButtons(chip.locator('xpath=..').locator(':scope > div button'))
      expect(boxes.map((b) => b.name)).toEqual([
        'Quick edit',
        'Quick delete',
        'Mark complete',
        'Lock event',
      ])
      for (const b of boxes) {
        expect(b.width, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.height, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.iconWidth, b.name).toBeLessThanOrEqual(ICON_PX)
        expect(b.iconHeight, b.name).toBeLessThanOrEqual(ICON_PX)
        expect(b.hitsEverywhere, b.name).toBe(true)
      }
    })

    test('current-time label reaches AA contrast', async ({ page }) => {
      await showStory(page, QUICK_ACTIONS, hex, isDark)
      const [fg, bg] = await page.getByTestId('time-gutter-label').evaluate((el) => {
        const s = getComputedStyle(el)
        const rgb = (v: string): number[] => (v.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
        return [rgb(s.color), rgb(s.backgroundColor)]
      })
      expect(contrast(fg!, bg!)).toBeGreaterThanOrEqual(AA_TEXT)
    })

    test('quick edit popover is named and its steppers are 24px targets', async ({ page }) => {
      await showStory(page, QUICK_ACTIONS, hex, isDark)
      await page.getByRole('button', { name: /^Morning run/ }).hover()
      await page.getByRole('button', { name: 'Quick edit' }).first().click()
      const dialog = page.getByRole('dialog', { name: 'Morning run' })
      await expect(dialog).toHaveAttribute('data-state', 'open')
      await dialog.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => a))),
      )

      const steppers = await measureButtons(dialog.locator('button[aria-label*="crement"]'))
      expect(steppers).toHaveLength(8)
      for (const b of steppers) {
        expect(b.width, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.height, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      }

      const results = await axeWithTargetSize(page).include('[role="dialog"]').analyze()
      expect(results.violations).toEqual([])
      expectTargetSizeMeasured(results)
    })

    test('TimeInput form size steppers are 24px targets', async ({ page }) => {
      await showStory(page, TIME_INPUT_MD, hex, isDark)
      const steppers = await measureButtons(
        page.locator('#storybook-root button[aria-label*="crement"]'),
      )
      expect(steppers).toHaveLength(4)
      for (const b of steppers) {
        expect(b.width, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.height, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      }
      const results = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(results.violations).toEqual([])
      expectTargetSizeMeasured(results)
    })
  })
}

// #233: below `sm` the chip renders no quick-action cluster. At 390px the 48px cluster was wider
// than a day column and covered the trigger's top 24px, so most taps toggled complete or lock.
// A tap anywhere on a chip now opens the popover, which carries complete and lock.
const PHONE_WIDTH = 'data-weekcalendarview--phone-width'
const PHONE = { width: 390, height: 844 }
const PHONE_CHIPS = ['Quick call', 'Midweek sync'] as const

for (const { theme, hex, isDark } of themes) {
  test.describe(`calendar chip on a phone #233 (${theme})`, () => {
    test.use({ viewport: PHONE, hasTouch: true })

    for (const title of PHONE_CHIPS) {
      test(`a tap anywhere on ${title} opens its popover`, async ({ page }) => {
        await showStory(page, PHONE_WIDTH, hex, isDark)
        for (const name of ['Quick edit', 'Quick delete', 'Lock event']) {
          await expect(page.getByRole('button', { name })).toHaveCount(0)
        }
        const trigger = page.getByRole('button', { name: new RegExp(`^${title}`) })
        const box = (await trigger.boundingBox())!
        const inset = HIT_PROBE_INSET_PX
        const points = [
          [box.x + inset, box.y + inset],
          [box.x + box.width - inset, box.y + inset],
          [box.x + box.width / 2, box.y + box.height / 2],
          [box.x + inset, box.y + box.height - inset],
          [box.x + box.width - inset, box.y + box.height - inset],
        ] as const
        for (const [x, y] of points) {
          await page.touchscreen.tap(x, y)
          const dialog = page.getByRole('dialog', { name: title })
          await expect(dialog, `tap at ${x},${y}`).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(dialog).toBeHidden()
        }
      })
    }

    test('the popover lock and complete actions work and are 24px targets', async ({ page }) => {
      await showStory(page, PHONE_WIDTH, hex, isDark)
      const trigger = page.getByRole('button', { name: /^Quick call/ })
      await trigger.tap()
      const dialog = page.getByRole('dialog', { name: 'Quick call' })
      await expect(dialog).toHaveAttribute('data-state', 'open')
      await dialog.evaluate((el) =>
        Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => a))),
      )

      const actions = await measureButtons(
        dialog.getByRole('button', { name: /^(Mark complete|Lock event)$/ }),
      )
      expect(actions.map((a) => a.name.trim())).toEqual(['Mark complete', 'Lock event'])
      for (const b of actions) {
        expect(b.width, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.height, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
        expect(b.hitsEverywhere, b.name).toBe(true)
      }

      const results = await axeWithTargetSize(page).include('[role="dialog"]').analyze()
      expect(results.violations).toEqual([])
      expectTargetSizeMeasured(results)

      await dialog.getByRole('button', { name: 'Lock event' }).tap()
      await expect(dialog.getByRole('button', { name: 'Unlock event' })).toBeVisible()
      await dialog.getByRole('button', { name: 'Mark complete' }).tap()
      await expect(dialog.getByRole('button', { name: 'Mark incomplete' })).toBeVisible()
    })
  })
}

// #233 re-review: on a touch tablet the cluster is wider than the trigger, so coarse pointers get
// no cluster at any width; and the cluster wrapper must not swallow taps over the idle (hidden)
// quick edit / delete area on desktop.
for (const width of [768, 1024]) {
  test.describe(`calendar chip on a ${width}px touch tablet #233`, () => {
    test.use({ viewport: { width, height: 1024 }, hasTouch: true, isMobile: true })

    for (const title of ['Team standup', 'Morning run']) {
      test(`a tap anywhere on ${title} opens its popover`, async ({ page }) => {
        await showStory(page, QUICK_ACTIONS, '09090b', true)
        expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
        await expect(page.getByRole('button', { name: 'Lock event' })).toHaveCount(0)
        const box = (await page
          .getByRole('button', { name: new RegExp(`^${title}`) })
          .boundingBox())!
        const inset = HIT_PROBE_INSET_PX
        for (const [x, y] of [
          [box.x + inset, box.y + inset],
          [box.x + box.width / 2, box.y + inset],
          [box.x + box.width - inset, box.y + inset],
          [box.x + box.width / 2, box.y + box.height / 2],
        ] as const) {
          await page.touchscreen.tap(x, y)
          const dialog = page.getByRole('dialog', { name: title })
          await expect(dialog, `tap at ${x},${y}`).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(dialog).toBeHidden()
        }
      })
    }
  })
}

// #268: a long press selects a chip on touch. A selected chip's 44px complete / lock cluster used
// to hang out of a 15-minute chip over the next one, so a tap meant for Breakfast toggled
// Stretch's lock or complete. On a coarse pointer the chip renders no cluster, selected or not;
// the popover carries complete and lock.
const DENSE_DAY = 'data-weekcalendarview--dense-day'
const DENSE_WEEK = 'data-weekcalendarview--dense-week'
const LONG_PRESS_HOLD_MS = 700
/** A tall chip's title starts at its top edge: the chip has no top padding. */
const TITLE_TOP_SLACK_PX = 4

for (const width of [390, 768]) {
  test.describe(`selected short chip on a ${width}px touch screen #268`, () => {
    test.use({ viewport: { width, height: 1024 }, hasTouch: true, isMobile: true })

    test('a tap on the chip below a selected one lands on that chip', async ({ page }) => {
      await showStory(page, DENSE_WEEK, '09090b', true)
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
      const stretch = page.getByRole('button', { name: /^Stretch\s*,\s*6:30/ })
      const stretchRoot = stretch.locator('xpath=..')
      const box = (await stretch.boundingBox())!
      const init = { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true, button: 0 }
      const at = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }
      await stretch.dispatchEvent('pointerdown', { ...init, ...at })
      await page.waitForTimeout(LONG_PRESS_HOLD_MS)
      await stretch.dispatchEvent('pointerup', { ...init, ...at })
      await expect(stretch).toHaveAccessibleName(/selected$/)
      // A one-line chip renders no cluster at all: complete and lock live in its popover.
      await expect(stretchRoot.locator(':scope > div button')).toHaveCount(0)
      await expect(stretchRoot.getByRole('checkbox')).toHaveCount(0)
      const before = await stretch.ariaSnapshot()

      const breakfast = page.getByRole('button', { name: /^Breakfast\s*,\s*6:45/ })
      const hitsBreakfast = await breakfast.evaluate((btn) => {
        const r = btn.getBoundingClientRect()
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        return hit !== null && btn.contains(hit)
      })
      expect(hitsBreakfast).toBe(true)

      // A selection exists, so the tap adds Breakfast to it instead of opening its popover.
      await expect(breakfast).not.toHaveAccessibleName(/selected$/)
      await breakfast.tap()
      await expect(breakfast).toHaveAccessibleName(/selected$/)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      // The tap changed nothing on Stretch: its role and name (title, time, selected) are as before.
      expect(await stretch.ariaSnapshot()).toBe(before)
    })
  })
}

// #275: a locked chip with no `onToggleLock` has its resting lock as the only lock. A fine pointer
// hides it while the cluster is revealed over the corner; on a coarse pointer no cluster ever
// shows, so a hover or focus that sticks after a tap must not hide it.
const LOCKED_NO_TOGGLE = 'data-calendareventchip--locked-no-lock-toggle'
const FIXED_CHIP = /^Fixed by the host/

/** The chip's resting lock: the aria-hidden corner span that is a direct child of its root. */
function restingLock(page: Page): Locator {
  return page
    .getByRole('button', { name: FIXED_CHIP })
    .locator('xpath=..')
    .locator(':scope > span[aria-hidden="true"]')
}

for (const { theme, hex, isDark } of themes) {
  test.describe(`resting lock of a locked chip without a lock toggle #275 (${theme})`, () => {
    test.describe('on a coarse pointer', () => {
      test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true })

      test('stays visible while hover and focus stick after a tap', async ({ page }) => {
        await showStory(page, LOCKED_NO_TOGGLE, hex, isDark)
        expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
        const trigger = page.getByRole('button', { name: FIXED_CHIP })
        const lock = restingLock(page)
        await expect(lock).toBeVisible()

        await trigger.tap()
        const dialog = page.getByRole('dialog', { name: 'Fixed by the host' })
        await expect(dialog).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
        // The tap left the chip hovered and focus returned to it: the states that hid the lock.
        await expect(trigger).toBeFocused()
        expect(await trigger.locator('xpath=..').evaluate((el) => el.matches(':hover'))).toBe(true)
        await expect(lock).toBeVisible()
        await expect(lock).toHaveCSS('display', 'flex')
      })
    })

    test.describe('on a fine pointer', () => {
      test.use({ viewport: { width: 1024, height: 768 } })

      test('shows at rest and steps aside on hover and focus, replaced by no second lock', async ({
        page,
      }) => {
        await showStory(page, LOCKED_NO_TOGGLE, hex, isDark)
        expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBe(true)
        const trigger = page.getByRole('button', { name: FIXED_CHIP })
        const lock = restingLock(page)
        await expect(lock).toBeVisible()

        await trigger.hover()
        await expect(lock).toBeHidden()
        await page.mouse.move(0, 0)
        await expect(lock).toBeVisible()
        await trigger.focus()
        await expect(lock).toBeHidden()
        // No lock button exists to take its place: nothing here can unlock the event.
        await expect(page.getByRole('button', { name: /lock event/i })).toHaveCount(0)
      })
    })
  })
}

interface Point {
  readonly x: number
  readonly y: number
}

/**
 * The centres of a chip's visible title and time text: each text node's glyph box, clipped to
 * its (truncating) element, to every clipping box up to the chip (a one-line chip's row clips a
 * time that wrapped away, #337) and to the chip, so the point sits on text a user can see and
 * aim at.
 */
function textCentres(trigger: HTMLElement): Point[] {
  const clip = (a: DOMRect, b: DOMRect): DOMRect =>
    new DOMRect(
      Math.max(a.left, b.left),
      Math.max(a.top, b.top),
      Math.min(a.right, b.right) - Math.max(a.left, b.left),
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
    )
  const chipEl = trigger.parentElement!
  const chip = chipEl.getBoundingClientRect()
  const walker = document.createTreeWalker(trigger, NodeFilter.SHOW_TEXT)
  const points: Point[] = []
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const el = node.parentElement!
    // The start time is aria-hidden yet visible (#604); only the zero-width break opportunity
    // and the sr-only range are not text a user can aim at.
    if (node.textContent!.replace(/\u200b/g, '').trim() === '' || el.closest('.sr-only') !== null) {
      continue
    }
    const range = document.createRange()
    range.selectNodeContents(node)
    let box = clip(clip(range.getBoundingClientRect(), el.getBoundingClientRect()), chip)
    for (let a = el.parentElement; a !== null && a !== chipEl; a = a.parentElement) {
      if (getComputedStyle(a).overflow !== 'visible') box = clip(box, a.getBoundingClientRect())
    }
    if (box.width > 0 && box.height > 0) {
      points.push({ x: box.left + box.width / 2, y: box.top + box.height / 2 })
    }
  }
  // The title, then the time.
  return points.slice(0, 2)
}

/** Whether each point hit-tests to `trigger` or something inside it. */
function hitsTrigger(trigger: HTMLElement, points: readonly Point[]): boolean[] {
  return points.map(({ x, y }) => {
    const hit = document.elementFromPoint(x, y)
    return hit !== null && trigger.contains(hit)
  })
}

// #268 review: on a fine pointer the hover cluster covered a 15-minute or narrow nested chip's
// title and time, so a click on the visible time text deleted the event with no dialog. The
// cluster now renders only where it fits beside a readable title; elsewhere a click opens the
// popover, which carries every action.
for (const width of [1280, 1600]) {
  test.describe(`dense week chip text under the mouse at ${width}px #268`, () => {
    test.use({ viewport: { width, height: 900 } })

    test("a hovered chip's title and time belong to its own trigger", async ({ page }) => {
      await showStory(page, DENSE_WEEK, '09090b', true)
      const triggers = page.locator('[aria-haspopup="dialog"]')
      const count = await triggers.count()
      expect(count).toBeGreaterThan(0)
      let withTime = 0
      for (let i = 0; i < count; i++) {
        const trigger = triggers.nth(i)
        const name = `${i}: ${await trigger.textContent()}`
        const points = await trigger.evaluate(textCentres)
        // The title, and the time where the whole title fits beside it (#337).
        expect(points.length, name).toBeGreaterThanOrEqual(1)
        if (points.length === 2) withTime++
        for (const p of points) {
          await page.mouse.move(p.x, p.y)
          expect(await trigger.evaluate(hitsTrigger, points), name).toEqual(points.map(() => true))
        }
      }
      expect(withTime).toBeGreaterThan(0)
    })

    test("a click on Mon 10:00 Water's time opens its popover and deletes nothing", async ({
      page,
    }) => {
      await showStory(page, DENSE_WEEK, '09090b', true)
      const waters = page.getByRole('button', { name: /^Water\b/ })
      const before = await waters.count()
      // Monday is the leftmost day carrying a 10:00 Water.
      const tens = page.getByRole('button', { name: /^Water\s*,\s*10:00/ })
      const lefts = await tens.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().x))
      const monday = tens.nth(lefts.indexOf(Math.min(...lefts)))
      const [, time] = await monday.evaluate(textCentres)
      expect(time, 'Mon 10:00 Water shows its time').toBeDefined()
      await page.mouse.click(time!.x, time!.y)
      await expect(page.getByRole('dialog', { name: 'Water' })).toBeVisible()
      expect(await waters.count()).toBe(before)
    })
  })
}

test.describe('calendar chip cluster on a 1280px desktop #233', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  // A mouse hovers before it clicks, which reveals the cluster, so this hit-tests the idle chip
  // directly: with nothing hovered, the hidden buttons' area belongs to the trigger. Since #268
  // every button is hidden at rest on an unlocked chip (complete and lock included); a locked chip
  // keeps only its lock showing.
  test('idle hit tests over the hidden cluster buttons land on the trigger', async ({ page }) => {
    await showStory(page, QUICK_ACTIONS, '09090b', true)
    for (const [title, hidden] of [
      ['Team standup', 4],
      ['Morning run', 4],
      ['Deep work', 3],
    ] as const) {
      const trigger = page.getByRole('button', { name: new RegExp(`^${title}`) })
      const hits = await trigger.evaluate((btn) =>
        [...btn.parentElement!.querySelectorAll(':scope > div button')]
          .filter((b) => getComputedStyle(b).opacity === '0')
          .map((b) => {
            const r = b.getBoundingClientRect()
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
            return hit !== null && btn.contains(hit)
          }),
      )
      expect(hits, title).toEqual(Array<boolean>(hidden).fill(true))
    }
    // The fixed event's lock shows at rest.
    const lock = page.getByRole('button', { name: 'Unlock event' })
    await expect(lock).toHaveCSS('opacity', '1')
  })

  for (const title of ['Morning run', 'Deep work']) {
    test(`the title of ${title} never runs under the cluster, idle or hovered`, async ({
      page,
    }) => {
      await showStory(page, QUICK_ACTIONS, '09090b', true)
      // Park the mouse away from every chip so "idle" really is idle.
      await page.mouse.move(0, 0)
      const trigger = page.getByRole('button', { name: new RegExp(`^${title}`) })
      const gap = (): Promise<number> =>
        trigger.locator('xpath=..').evaluate((root) => {
          const title = root.querySelector(':scope > button > div')!
          const s = getComputedStyle(title)
          const textRight = title.getBoundingClientRect().right - parseFloat(s.paddingRight)
          const visible = [...root.querySelectorAll(':scope > div button')].filter(
            (b) => getComputedStyle(b).opacity !== '0',
          )
          return Math.min(...visible.map((b) => b.getBoundingClientRect().left)) - textRight
        })
      expect(await gap()).toBeGreaterThanOrEqual(0)
      await trigger.hover()
      await expect(
        trigger.locator('xpath=..').getByRole('button', { name: 'Quick edit' }),
      ).toHaveCSS('opacity', '1')
      expect(await gap()).toBeGreaterThanOrEqual(0)
    })
  }

  test('a tall chip has its title at the top, not centred', async ({ page }) => {
    await showStory(page, DENSE_DAY, '09090b', true)
    const root = page.getByRole('button', { name: /^Work\b/ }).locator('xpath=..')
    const { offset, height } = await root.evaluate((el) => {
      const box = el.getBoundingClientRect()
      const title = el.querySelector(':scope > button > div')!.getBoundingClientRect()
      return { offset: title.top - box.top, height: box.height }
    })
    // Work runs 08:30-17:00, so the chip is far taller than its title.
    expect(height).toBeGreaterThan(TITLE_TOP_SLACK_PX * 20)
    expect(offset).toBeGreaterThanOrEqual(0)
    expect(offset).toBeLessThanOrEqual(TITLE_TOP_SLACK_PX)
  })

  // A standalone chip with no definite width sizes to its content. Were the chip root a size
  // container (#268 did that for a while) it would shrink to its padding, 8px wide. Only
  // WeekCalendarView makes its chips containers; outside one, the cluster shows from `sm` up.
  test('a chip with no explicit width sizes to its title and shows its cluster', async ({
    page,
  }) => {
    await showStory(page, 'data-calendareventchip--no-explicit-width', '09090b', true)
    await page.mouse.move(0, 0)
    const trigger = page.getByRole('button', { name: /^Team standup/ })
    const root = trigger.locator('xpath=..')
    const layout = await root.evaluate((el) => {
      const title = el.querySelector(':scope > button > div')!
      return {
        containerType: getComputedStyle(el).containerType,
        width: el.getBoundingClientRect().width,
        titleCut: title.scrollWidth > title.clientWidth,
      }
    })
    expect(layout.width).toBeGreaterThan(MIN_TARGET_PX * 2)
    expect(layout.titleCut).toBe(false)
    expect(layout.containerType).toBe('normal')
    const edit = root.getByRole('button', { name: 'Quick edit' })
    await expect(edit).toHaveCSS('opacity', '0')
    await trigger.hover()
    await expect(edit).toHaveCSS('opacity', '1')
    await expect(root.getByRole('button', { name: 'Quick delete' })).toHaveCSS('opacity', '1')
  })

  test('icons stay 12px on a completed, locked chip', async ({ page }) => {
    await showStory(page, QUICK_ACTIONS, '09090b', true)
    const trigger = page.getByRole('button', { name: /^Deep work/ })
    await trigger.hover()
    const boxes = await measureButtons(trigger.locator('xpath=..').locator(':scope > div button'))
    expect(boxes.map((b) => b.name)).toEqual([
      'Quick edit',
      'Quick delete',
      'Mark incomplete',
      'Unlock event',
    ])
    for (const b of boxes) {
      expect(b.width, b.name).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      expect(b.iconWidth, b.name).toBeLessThanOrEqual(ICON_PX)
      expect(b.iconHeight, b.name).toBeLessThanOrEqual(ICON_PX)
    }
  })
})
