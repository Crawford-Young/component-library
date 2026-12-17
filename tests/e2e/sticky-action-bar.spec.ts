import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

const PHONE = { width: 390, height: 700 }
/** Sub-pixel rounding allowed when comparing the bar's position with an edge. */
const PIXEL_TOLERANCE = 1
/** The inner scroller's 1px bottom border sits between its padding box and the bar. */
const SCROLLER_BORDER_PX = 1
/** A focused input may touch the bar's top edge but never cross it (WCAG 2.4.11). */
const OVERLAP_TOLERANCE = 0
const SMALL_PHONE = { width: 320, height: 700 }
const SCROLL_STABLE_FRAMES = 3

test.use({ viewport: PHONE })

test('StickyActionBar stays at the viewport bottom before and after scrolling', async ({
  page,
}) => {
  await openStory(page, 'layout-stickyactionbar--long-form')
  const bar = page.getByRole('form', { name: 'Profile' }).locator('> div').last()
  const bottomGap = async (): Promise<number> =>
    page.evaluate(
      (selector) =>
        window.innerHeight - document.querySelector(selector)!.getBoundingClientRect().bottom,
      'form[aria-label="Profile"] > div:last-child',
    )

  await expect(bar.getByRole('button', { name: 'Save' })).toBeVisible()
  expect(Math.abs(await bottomGap())).toBeLessThanOrEqual(PIXEL_TOLERANCE)

  await page.mouse.move(PHONE.width / 2, PHONE.height / 2)
  await page.mouse.wheel(0, 600)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
  await expect(bar.getByRole('button', { name: 'Save' })).toBeVisible()
  expect(Math.abs(await bottomGap())).toBeLessThanOrEqual(PIXEL_TOLERANCE)
})

test('StickyActionBar bottom padding reserves the 0.75rem floor', async ({ page }) => {
  await openStory(page, 'layout-stickyactionbar--long-form')
  const padding = await page.evaluate(
    () =>
      getComputedStyle(document.querySelector('form[aria-label="Profile"] > div:last-child')!)
        .paddingBottom,
  )
  expect(padding).toBe('12px')
})

test('StickyActionBar stays at the bottom of an inner scroller after scrolling', async ({
  page,
}) => {
  await openStory(page, 'layout-stickyactionbar--inner-scroll')
  const scroller = page.getByTestId('scroller')
  const save = scroller.getByRole('button', { name: 'Save' })
  const gap = async (): Promise<number> =>
    scroller.evaluate((el) => {
      const bar = el.lastElementChild as HTMLElement
      return el.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom
    })

  await expect(save).toBeVisible()
  expect(Math.abs((await gap()) - SCROLLER_BORDER_PX)).toBeLessThanOrEqual(PIXEL_TOLERANCE)

  await scroller.evaluate((el) => el.scrollTo({ top: 300 }))
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(200)
  await expect(save).toBeVisible()
  expect(Math.abs((await gap()) - SCROLLER_BORDER_PX)).toBeLessThanOrEqual(PIXEL_TOLERANCE)
})

const FIELD_COUNT = 24

// WCAG 2.2 2.4.11 Focus Not Obscured: every input real Tab presses reach clears the bar.
const tabThroughInputs = async (
  page: Page,
  inputPrefix: string,
  barSelector: string,
  scrollerSelector: string | null,
): Promise<{ readonly obscured: number[]; readonly reached: string[] }> => {
  const obscured: number[] = []
  const reached: string[] = []
  for (let i = 0; i < FIELD_COUNT; i += 1) {
    await page.keyboard.press('Tab')
    // Wait for the browser's scroll-into-view to settle: the position holds for several frames.
    await page.evaluate(
      async ({ scroller, frames }) => {
        const position = (): number =>
          window.scrollY + (scroller ? document.querySelector(scroller)!.scrollTop : 0)
        let last = position()
        let stable = 0
        while (stable < frames) {
          await new Promise((resolve) => requestAnimationFrame(resolve))
          const now = position()
          stable = now === last ? stable + 1 : 0
          last = now
        }
      },
      { scroller: scrollerSelector, frames: SCROLL_STABLE_FRAMES },
    )
    const { id, overlap } = await page.evaluate((bar) => {
      const input = document.activeElement as HTMLElement
      const barTop = document.querySelector(bar)!.getBoundingClientRect().top
      return { id: input.id, overlap: input.getBoundingClientRect().bottom - barTop }
    }, barSelector)
    reached.push(id)
    if (overlap > OVERLAP_TOLERANCE) obscured.push(i)
  }
  return { obscured, reached }
}

const expectedIds = (prefix: string): string[] =>
  Array.from({ length: FIELD_COUNT }, (_, i) => `${prefix}${i}`)

const INNER_BAR = '[data-testid="scroller"] > div:last-child'
const INNER_SCROLLER = '[data-testid="scroller"]'

test('InnerScroll: no focused input ends up behind the bar', async ({ page }) => {
  await openStory(page, 'layout-stickyactionbar--inner-scroll')
  const { obscured, reached } = await tabThroughInputs(
    page,
    'inner-field-',
    INNER_BAR,
    INNER_SCROLLER,
  )
  expect(reached).toEqual(expectedIds('inner-field-'))
  expect(obscured).toEqual([])
})

test('InnerScrollTouch: no focused input ends up behind a touch-size bar', async ({ page }) => {
  await openStory(page, 'layout-stickyactionbar--inner-scroll-touch')
  const { obscured, reached } = await tabThroughInputs(
    page,
    'touch-field-',
    INNER_BAR,
    INNER_SCROLLER,
  )
  expect(reached).toEqual(expectedIds('touch-field-'))
  expect(obscured).toEqual([])
})

test('LongForm: no focused input ends up behind the bar', async ({ page }) => {
  await openStory(page, 'layout-stickyactionbar--long-form')
  const { obscured, reached } = await tabThroughInputs(
    page,
    'field-',
    'form[aria-label="Profile"] > div:last-child',
    null,
  )
  expect(reached).toEqual(expectedIds('field-'))
  expect(obscured).toEqual([])
})

// A coarse pointer gives default Buttons `min-h-11`, so the default bar is 4px taller (69px).
test.describe('coarse pointer', () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true })

  test('LongForm: no focused input ends up behind the bar', async ({ page }) => {
    await openStory(page, 'layout-stickyactionbar--long-form')
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    const { obscured, reached } = await tabThroughInputs(
      page,
      'field-',
      'form[aria-label="Profile"] > div:last-child',
      null,
    )
    expect(reached).toEqual(expectedIds('field-'))
    expect(obscured).toEqual([])
  })

  test('InnerScroll: no focused input ends up behind the bar', async ({ page }) => {
    await openStory(page, 'layout-stickyactionbar--inner-scroll')
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    const { obscured, reached } = await tabThroughInputs(
      page,
      'inner-field-',
      INNER_BAR,
      INNER_SCROLLER,
    )
    expect(reached).toEqual(expectedIds('inner-field-'))
    expect(obscured).toEqual([])
  })
})

test.describe('at 320px', () => {
  test.use({ viewport: SMALL_PHONE })

  test('three long-labelled actions wrap instead of overflowing sideways', async ({ page }) => {
    await openStory(page, 'layout-stickyactionbar--many-actions')
    const scroller = page.getByTestId('scroller')
    await expect(scroller.getByRole('button', { name: 'Save and continue' })).toBeVisible()
    // `justify-end` overflow runs off the left edge, where scrollWidth cannot see it: compare
    // every button's box with the bar's.
    const outside = await scroller.evaluate((el) => {
      const bar = el.lastElementChild as HTMLElement
      const box = bar.getBoundingClientRect()
      return [...bar.querySelectorAll('button')].filter((button) => {
        const { left, right } = button.getBoundingClientRect()
        return left < box.left || right > box.right
      }).length
    })
    expect(outside).toBe(0)
  })
})
