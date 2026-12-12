import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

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
const AA_TEXT = 4.5
// The chip's 8px corner radius (overflow-hidden) clips a ~14px² sliver off the last box's outer
// corner; probing 3px in stays inside that arc and still catches any real loss of hit area.
const HIT_PROBE_INSET_PX = 3

const themes = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

async function openStory(page: Page, id: string, hex: string, isDark: boolean): Promise<void> {
  await page.clock.setFixedTime(NOW)
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  // Assert the theme actually applied before trusting any result.
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

function axeWithTargetSize(page: Page): AxeBuilder {
  return new AxeBuilder({ page }).options({ rules: { 'target-size': { enabled: true } } })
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

function luminance([r, g, b]: readonly number[]): number {
  const lin = (c: number): number => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!)
}

function contrast(a: readonly number[], b: readonly number[]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

for (const { theme, hex, isDark } of themes) {
  test.describe(`calendar a11y #222 (${theme})`, () => {
    test('WeekCalendarView QuickActions has no axe violations, target-size on', async ({
      page,
    }) => {
      await openStory(page, QUICK_ACTIONS, hex, isDark)
      await expect(page.getByTestId('time-gutter-label')).toBeVisible()

      const idle = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(idle.violations).toEqual([])

      // Hover reveals quick edit / delete; sweep again with all four buttons showing.
      await page.getByRole('button', { name: /^Morning run/ }).hover()
      await expect(page.getByRole('button', { name: 'Quick edit' }).first()).toHaveCSS(
        'opacity',
        '1',
      )
      const hovered = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(hovered.violations).toEqual([])
    })

    test('chip cluster buttons are 24px targets around 12px icons', async ({ page }) => {
      await openStory(page, QUICK_ACTIONS, hex, isDark)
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
      await openStory(page, QUICK_ACTIONS, hex, isDark)
      const [fg, bg] = await page.getByTestId('time-gutter-label').evaluate((el) => {
        const s = getComputedStyle(el)
        const rgb = (v: string): number[] => (v.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
        return [rgb(s.color), rgb(s.backgroundColor)]
      })
      expect(contrast(fg!, bg!)).toBeGreaterThanOrEqual(AA_TEXT)
    })

    test('quick edit popover is named and its steppers are 24px targets', async ({ page }) => {
      await openStory(page, QUICK_ACTIONS, hex, isDark)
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
    })

    test('TimeInput form size steppers are 24px targets', async ({ page }) => {
      await openStory(page, TIME_INPUT_MD, hex, isDark)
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
        await openStory(page, PHONE_WIDTH, hex, isDark)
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
      await openStory(page, PHONE_WIDTH, hex, isDark)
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
        await openStory(page, QUICK_ACTIONS, '09090b', true)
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

// #268: on a coarse pointer a selected chip shows complete and lock as 44px targets. A 15-minute
// chip is 14px tall, so the cluster hangs out of the chip over the one below; it must not be
// clipped by the chip or covered by its neighbour.
const DENSE_DAY = 'data-weekcalendarview--dense-day'
const TOUCH_TARGET_PX = 44
const LONG_PRESS_HOLD_MS = 700
const SELECTED_COMPLETE_AND_LOCK = 'data-calendareventchip--selected-complete-and-lock'
/** A tall chip's title starts at its top edge: the chip has no top padding. */
const TITLE_TOP_SLACK_PX = 4

test.describe('selected short chip on a touch tablet #268', () => {
  test.use({ viewport: { width: 1024, height: 1024 }, hasTouch: true, isMobile: true })

  test('long-press selects; complete and lock are whole 44px targets that work', async ({
    page,
  }) => {
    await openStory(page, DENSE_DAY, '09090b', true)
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    const trigger = page.getByRole('button', { name: /^Stretch/ })
    const root = trigger.locator('xpath=..')
    await expect(root.getByRole('checkbox')).toBeHidden()
    const box = (await trigger.boundingBox())!
    const init = { pointerId: 9, pointerType: 'touch', isPrimary: true, bubbles: true, button: 0 }
    const at = { clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }
    await trigger.dispatchEvent('pointerdown', { ...init, ...at })
    await page.waitForTimeout(LONG_PRESS_HOLD_MS)
    await trigger.dispatchEvent('pointerup', { ...init, ...at })
    await expect(trigger).toHaveAccessibleName(/selected$/)

    const targets = await measureButtons(root.locator(':scope > div button:visible'))
    expect(targets.map((b) => b.name)).toEqual(['Mark complete', 'Lock event'])
    for (const b of targets) {
      expect(b.width, b.name).toBeGreaterThanOrEqual(TOUCH_TARGET_PX)
      expect(b.height, b.name).toBeGreaterThanOrEqual(TOUCH_TARGET_PX)
      // Hit tests at every corner land on the button: not clipped, not under Breakfast.
      expect(b.hitsEverywhere, b.name).toBe(true)
    }
    // The title still truncates inside the chip rather than spilling out of it.
    const titleFits = await root.evaluate((el) => {
      const title = el.querySelector(':scope > button span')!
      return title.getBoundingClientRect().right <= el.getBoundingClientRect().right
    })
    expect(titleFits).toBe(true)

    await root.getByRole('checkbox', { name: 'Mark complete' }).tap()
    await expect(root.getByRole('checkbox', { name: 'Mark incomplete' })).toBeVisible()
    await root.getByRole('button', { name: 'Lock event' }).tap()
    await expect(root.getByRole('button', { name: 'Unlock event' })).toBeVisible()
  })
  // A tablet keeps focus-within (and sticky hover) after a tap. The fine-pointer hover reserve
  // (24px per button: 48px here) must not replace the 88px the two 44px targets need.
  test('with focus inside a selected chip, the title clears both 44px targets', async ({
    page,
  }) => {
    await openStory(page, SELECTED_COMPLETE_AND_LOCK, '09090b', true)
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    const root = page.getByRole('button', { name: /^Morning stretch routine/ }).locator('xpath=..')
    await root.getByRole('checkbox', { name: 'Mark complete' }).focus()
    const { textRight, clusterLeft } = await root.evaluate((el) => {
      const title = el.querySelector(':scope > button > div')!
      const right = title.getBoundingClientRect().right
      const buttons = [...el.querySelectorAll(':scope > div button')]
      return {
        textRight: right - parseFloat(getComputedStyle(title).paddingRight),
        clusterLeft: Math.min(...buttons.map((b) => b.getBoundingClientRect().left)),
      }
    })
    expect(textRight).toBeLessThanOrEqual(clusterLeft)
  })
})

test.describe('calendar chip cluster on a 1280px desktop #233', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  // A mouse hovers before it clicks, which reveals the cluster, so this hit-tests the idle chip
  // directly: with nothing hovered, the hidden buttons' area belongs to the trigger. Since #268
  // every button is hidden at rest on an unlocked chip (complete and lock included); a locked chip
  // keeps only its lock showing.
  test('idle hit tests over the hidden cluster buttons land on the trigger', async ({ page }) => {
    await openStory(page, QUICK_ACTIONS, '09090b', true)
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
      await openStory(page, QUICK_ACTIONS, '09090b', true)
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
    await openStory(page, DENSE_DAY, '09090b', true)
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

  test('icons stay 12px on a completed, locked chip', async ({ page }) => {
    await openStory(page, QUICK_ACTIONS, '09090b', true)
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
