import { expect, test } from '@playwright/test'

/*
 * #271: an `<img>` whose fetch fails (CSP connect-src, CORS, offline) used to reject the whole
 * html-to-image capture, so the report went out as "Screenshot unavailable.". Real fetch and
 * canvas rendering, which happy-dom cannot do.
 */
const STORY = 'feedback-feedbackwidget--default'
const BROKEN_IMAGE = 'https://unreachable.example.test/avatar.png'

test('a report still gets its screenshot when an image fetch fails', async ({ page }) => {
  // Trailing `*`: html-to-image cache-busts its fetch with `?<timestamp>`, and a string glob is
  // anchored, so the bare URL would only abort the page's own load.
  await page.route(`${BROKEN_IMAGE}*`, (route) => route.abort('failed'))
  await page.goto(`/iframe.html?id=${STORY}&viewMode=story`)
  await page.waitForSelector('#storybook-root:not([hidden]) > *', { timeout: 15_000 })
  await page.evaluate((src) => {
    const img = document.createElement('img')
    img.src = src
    img.alt = ''
    img.width = 32
    img.height = 32
    document.querySelector('#storybook-root')?.append(img)
  }, BROKEN_IMAGE)

  await page.getByRole('button', { name: 'Report', exact: true }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible({ timeout: 15_000 })
  await expect(dialog.getByRole('img', { name: 'Screenshot of the page' })).toBeVisible()
  await expect(dialog.getByText('Screenshot unavailable.')).toHaveCount(0)
})
