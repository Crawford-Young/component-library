import { expect, test } from '@playwright/test'
import { STORY_TIMEOUT_MS, openStory } from './story'

/*
 * #621: the dialog is open while the screenshot renders, and its scroll lock sets
 * `body { overflow: hidden !important }`. html-to-image clones that rule, so on a
 * `html, body { height: 100% }` page the clone was clipped to the body box and the lower part
 * of the shot came out blank. The fix overrides it on the clone only: the live lock (and its
 * scrollbar compensation) must stay put for the whole capture. Real rendering, which happy-dom
 * cannot do.
 */
const STORY = 'feedback-feedbackwidget--default'
const VIEWPORT = { width: 1000, height: 700 }
const SCROLL_Y = 500
const TALL = 3000
// The bottom quarter of the shot: well below the body box (viewport height minus the scroll).
const SAMPLE_FROM = 0.75
// Pure red with some antialiasing slack, fully opaque (a blank clone is transparent).
const RED_MIN = 200
const OTHER_MAX = 60
const OPAQUE_MIN = 200
const MIN_RED_SHARE = 0.9

test('the screenshot is not blank below the body box while the dialog is open', async ({
  page,
}) => {
  await page.setViewportSize(VIEWPORT)
  await openStory(page, STORY)
  await page.evaluate(
    ({ scrollY, tall }) => {
      document.body.classList.remove('sb-main-centered')
      document.documentElement.style.height = '100%'
      document.body.style.height = '100%'
      const content = document.createElement('div')
      content.style.cssText = `position:relative;height:${tall}px;background:#ff0000`
      document.body.append(content)
      window.scrollTo(0, scrollY)
      const log: (string | null)[] = []
      Object.assign(window, { lockLog: log })
      new MutationObserver(() =>
        log.push(document.body.getAttribute('data-scroll-locked')),
      ).observe(document.body, { attributes: true, attributeFilter: ['data-scroll-locked'] })
    },
    { scrollY: SCROLL_Y, tall: TALL },
  )

  // A DOM click: Playwright's own click scrolls the trigger into view and would undo the scroll.
  await page.getByRole('button', { name: 'Report', exact: true }).dispatchEvent('click')

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  const openBox = await dialog.boundingBox()
  const shot = dialog.getByRole('img', { name: 'Screenshot of the page' })
  await expect(shot).toBeVisible({ timeout: STORY_TIMEOUT_MS })

  // The live lock was set once and never lifted, so the dialog never shifted under the user.
  const lockLog = await page.evaluate(() => (window as unknown as { lockLog: unknown[] }).lockLog)
  expect(lockLog.length).toBeGreaterThan(0)
  expect(lockLog.every((value) => value !== null)).toBe(true)
  expect(await dialog.boundingBox()).toEqual(openBox)

  const redShare = await shot.evaluate(
    async (img: HTMLImageElement, limits) => {
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const top = Math.floor(canvas.height * limits.sampleFrom)
      const { data } = ctx.getImageData(0, top, canvas.width, canvas.height - top)
      let red = 0
      for (let i = 0; i < data.length; i += 4) {
        if (
          data[i] > limits.redMin &&
          data[i + 1] < limits.otherMax &&
          data[i + 2] < limits.otherMax &&
          data[i + 3] > limits.opaqueMin
        ) {
          red++
        }
      }
      return red / (data.length / 4)
    },
    { sampleFrom: SAMPLE_FROM, redMin: RED_MIN, otherMax: OTHER_MAX, opaqueMin: OPAQUE_MIN },
  )
  expect(redShare).toBeGreaterThan(MIN_RED_SHARE)
})
