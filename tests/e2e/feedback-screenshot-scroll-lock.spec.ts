import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * #621: the dialog is open while the screenshot renders, and its scroll lock sets
 * `body { overflow: hidden !important }`. html-to-image clones that rule, so on a
 * `html, body { height: 100% }` page the clone was clipped to the body box and the lower part
 * of the shot came out blank. Real rendering, which happy-dom cannot do.
 */
const STORY = 'feedback-feedbackwidget--default'
const VIEWPORT = { width: 1000, height: 700 }
const SCROLL_Y = 500
const TALL = 3000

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
    },
    { scrollY: SCROLL_Y, tall: TALL },
  )

  // A DOM click: Playwright's own click scrolls the trigger into view and would undo the scroll.
  await page.getByRole('button', { name: 'Report', exact: true }).dispatchEvent('click')

  const dialog = page.getByRole('dialog')
  const shot = dialog.getByRole('img', { name: 'Screenshot of the page' })
  await expect(shot).toBeVisible({ timeout: 15_000 })

  // Share of the bottom quarter of the shot that is the tall red content (blank = transparent).
  const redShare = await shot.evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    if (ctx === null) throw new Error('no 2d context')
    ctx.drawImage(img, 0, 0)
    const top = Math.floor(canvas.height * 0.75)
    const { data } = ctx.getImageData(0, top, canvas.width, canvas.height - top)
    let red = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 200 && data[i + 1] < 60 && data[i + 2] < 60 && data[i + 3] > 200) red++
    }
    return red / (data.length / 4)
  })
  expect(redShare).toBeGreaterThan(0.9)
})
