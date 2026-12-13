import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * #371: under `fixedWindow`, events wholly outside the window are not drawn; a marker at the edge
 * they fall past lists them as chips with their own popovers. FixedWindowSleepEvents holds the
 * 7am–11pm `dayWindows` union: Monday 4 has two events before 7am (Dawn swim, Stretch).
 */

const STORY = 'data-weekcalendarview--fixed-window-sleep-events'
const MONDAY_BEFORE = '2 events while asleep before 7am on Monday 4'
const LIST = 'Monday 4, before 7am'
const PHONE = { width: 390, height: 844 } as const
const MIN_TARGET_PX = 24

const THEMES = [
  { theme: 'dark', hex: '09090b', isDark: true },
  { theme: 'light', hex: 'ffffff', isDark: false },
] as const

async function openStory(page: Page, hex: string, isDark: boolean): Promise<void> {
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story&globals=backgrounds.value:!hex(${hex})`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
    .toBe(isDark)
}

function axeWithTargetSize(page: Page): AxeBuilder {
  return new AxeBuilder({ page }).options({ rules: { 'target-size': { enabled: true } } })
}

/** The marker's list, opened from the marker. */
async function openList(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: MONDAY_BEFORE }).click()
  const list = page.getByRole('dialog', { name: LIST })
  await expect(list).toBeVisible()
  return list
}

/** A listed chip's own popover, opened from the list. */
async function openChip(page: Page, list: Locator, title: string): Promise<Locator> {
  await list.getByRole('button', { name: new RegExp(`^${title}`) }).click()
  const popover = page.getByRole('dialog', { name: title })
  await expect(popover).toBeVisible()
  return popover
}

for (const { theme, hex, isDark } of THEMES) {
  test.describe(`FixedWindowSleepEvents (${theme})`, () => {
    test('marker list and a listed chip popover are axe-clean, target-size on', async ({
      page,
    }) => {
      await openStory(page, hex, isDark)
      const markers = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(markers.violations).toEqual([])
      const list = await openList(page)
      await openChip(page, list, 'Dawn swim')
      const dialogs = await axeWithTargetSize(page).include('[role="dialog"]').analyze()
      expect(dialogs.violations).toEqual([])
    })

    test('Escape closes the chip popover first, then the list, focus back on each opener', async ({
      page,
    }) => {
      await openStory(page, hex, isDark)
      const marker = page.getByRole('button', { name: MONDAY_BEFORE })
      // By keyboard: the marker is a button in the tab order.
      await marker.focus()
      await page.keyboard.press('Enter')
      const list = page.getByRole('dialog', { name: LIST })
      await expect(list).toBeVisible()
      const swim = list.getByRole('button', { name: /^Dawn swim/ })
      await swim.focus()
      await page.keyboard.press('Enter')
      const popover = page.getByRole('dialog', { name: 'Dawn swim' })
      await expect(popover).toBeVisible()

      await page.keyboard.press('Escape')
      await expect(popover).toBeHidden()
      await expect(list).toBeVisible()
      await expect(swim).toBeFocused()

      await page.keyboard.press('Escape')
      await expect(list).toBeHidden()
      await expect(marker).toBeFocused()
    })

    test('edits and deletes hidden events through the list; focus never falls to the page', async ({
      page,
    }) => {
      await openStory(page, hex, isDark)
      let list = await openList(page)
      const stretch = await openChip(page, list, 'Stretch')
      await stretch.getByRole('button', { name: 'Edit' }).click()
      await stretch.getByLabel('Title').fill('Long stretch')
      await stretch.getByRole('button', { name: 'Save' }).click()
      await expect(list.getByRole('button', { name: /^Long stretch/ })).toBeVisible()

      const swim = await openChip(page, list, 'Dawn swim')
      await swim.getByRole('button', { name: 'Delete' }).click()
      await expect(
        page.getByRole('button', { name: '1 event while asleep before 7am on Monday 4' }),
      ).toBeVisible()
      await expect(list.getByRole('listitem')).toHaveCount(1)
      await expect(list).toBeFocused()

      list = page.getByRole('dialog', { name: LIST })
      const last = await openChip(page, list, 'Long stretch')
      await last.getByRole('button', { name: 'Delete' }).click()
      await expect(page.getByRole('button', { name: /before 7am on Monday 4/ })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Mon 4' })).toBeFocused()
    })

    test('at 390px the marker shows the moon and count, its name unchanged', async ({ page }) => {
      await page.setViewportSize(PHONE)
      await openStory(page, hex, isDark)
      const marker = page.getByRole('button', { name: MONDAY_BEFORE })
      const words = marker.getByText('while asleep')
      await expect(words).toHaveCSS('position', 'absolute')
      const box = (await marker.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(MIN_TARGET_PX)
      // The visible count and moon fit inside the marker, nothing clipped past its edge.
      const fits = await marker.evaluate((el) => el.scrollWidth <= el.clientWidth)
      expect(fits).toBe(true)
      const markers = await axeWithTargetSize(page).include('#storybook-root').analyze()
      expect(markers.violations).toEqual([])

      const list = await openList(page)
      const listBox = (await list.boundingBox())!
      expect(listBox.x).toBeGreaterThanOrEqual(0)
      expect(listBox.x + listBox.width).toBeLessThanOrEqual(PHONE.width)
    })
  })
}

// Measured with this suite's DejaVu Sans (wider than common UI fonts) at 10px: the marker needs
// 94px ("1 while asleep"), 100px ("88 while asleep"), 99px ("1 outside hours") and 105px
// ("88 outside hours"). At 912px a 7-day column's marker has ~114px, room for either wording.
const ROOMY = { width: 912, height: 800 } as const

test('a column with room for the words shows them, fully, in both wordings', async ({ page }) => {
  await page.setViewportSize(ROOMY)
  for (const { id, words } of [
    { id: STORY, words: 'while asleep' },
    { id: 'data-weekcalendarview--fixed-window', words: 'outside hours' },
  ]) {
    await page.goto(`/iframe.html?id=${id}&viewMode=story`)
    await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
    const marker = page.getByRole('button', { name: /before \d+am on Monday 4/ })
    await expect(marker.getByText(words)).toHaveCSS('position', 'static')
    expect(await marker.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  }
})
