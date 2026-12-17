import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

const PHONE = { width: 390, height: 700 }
const PIXEL_TOLERANCE = 1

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
  expect(Math.abs(await gap())).toBeLessThanOrEqual(PIXEL_TOLERANCE + 2)

  await scroller.evaluate((el) => el.scrollTo({ top: 300 }))
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(200)
  await expect(save).toBeVisible()
  expect(Math.abs(await gap())).toBeLessThanOrEqual(PIXEL_TOLERANCE + 2)
})

const FIELD_COUNT = 24

// WCAG 2.2 2.4.11 Focus Not Obscured: every input keyboard focus reaches clears the bar.
const tabThroughInputs = async (
  page: Page,
  inputPrefix: string,
  barSelector: string,
): Promise<number[]> => {
  const obscured: number[] = []
  await page.locator(`#${inputPrefix}0`).focus()
  for (let i = 0; i < FIELD_COUNT; i += 1) {
    await page.locator(`#${inputPrefix}${i}`).focus()
    // Focus alone scrolls the field only to the scrollport edge; wait for scroll to settle.
    await page.waitForTimeout(100)
    const overlap = await page.evaluate(
      ({ id, bar }) => {
        const input = document.getElementById(id)!.getBoundingClientRect()
        const barTop = document.querySelector(bar)!.getBoundingClientRect().top
        return input.bottom - barTop
      },
      { id: `${inputPrefix}${i}`, bar: barSelector },
    )
    if (overlap > PIXEL_TOLERANCE) obscured.push(i)
  }
  return obscured
}

test('InnerScroll: no focused input ends up behind the bar', async ({ page }) => {
  await openStory(page, 'layout-stickyactionbar--inner-scroll')
  const obscured = await tabThroughInputs(
    page,
    'inner-field-',
    '[data-testid="scroller"] > div:last-child',
  )
  expect(obscured).toEqual([])
})

test('LongForm: no focused input ends up behind the bar', async ({ page }) => {
  await openStory(page, 'layout-stickyactionbar--long-form')
  const obscured = await tabThroughInputs(
    page,
    'field-',
    'form[aria-label="Profile"] > div:last-child',
  )
  expect(obscured).toEqual([])
})
