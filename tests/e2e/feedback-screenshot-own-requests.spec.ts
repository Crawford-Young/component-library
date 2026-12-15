import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * #328: a screenshot's own requests and stylesheet errors stay out of the capture, while the
 * app's own requests and console lines in the same window are kept. Real html-to-image in real
 * Chromium (the marker init must reach `window.fetch` by reference, and a cross-origin sheet
 * really throws on `cssRules`), which happy-dom cannot show.
 */
const STORY = 'feedback-feedbackwidget--default'
// Served by the Storybook dev server, so the capture and screenshot share one module instance.
const FEEDBACK_MODULE = '/src/components/ui/feedback-widget/index.ts'
const PRIVATE_HOST = 'example.test'
const BACKDROP = 'https://cdn.example.test/private/backdrop.png'
const SHEET = 'https://fonts.example.test/private/theme.css'
const FONT = 'https://fonts.example.test/private/brand.woff2'
const CREDENTIAL_IMAGE = 'https://user:secret@cdn.example.test/private/avatar.png'
const APP_REQUEST = '/index.json?from=app'

interface CapturedContext {
  readonly network: readonly { readonly path: string }[]
  readonly console: readonly { readonly message: string }[]
}

test('a screenshot keeps its own requests and errors out, and the app’s in', async ({ page }) => {
  // Registered first: Playwright tries the last-registered matching route first, so the
  // backdrop's 404 below wins over this catch-all abort.
  await page.route('https://cdn.example.test/**', (route) => route.abort('failed'))
  await page.route(`${BACKDROP}*`, (route) =>
    route.fulfill({ status: 404, body: 'Not found: /private/backdrop.png' }),
  )
  await page.route(`${FONT}*`, (route) => route.fulfill({ status: 404, body: 'Not found' }))
  await page.route(SHEET, (route) =>
    route.fulfill({
      contentType: 'text/css',
      headers: { 'access-control-allow-origin': '*' },
      body: `@font-face { font-family: Brand; src: url(${FONT}); }`,
    }),
  )
  await openStory(page, STORY)

  const context = await page.evaluate(
    async ({ modulePath, backdrop, sheet, credentialImage, appRequest }) => {
      // No `crossorigin`: its rules are unreadable, so html-to-image fetches the sheet itself.
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = sheet
      const loaded = new Promise((resolve) => {
        link.onload = resolve
        link.onerror = resolve
      })
      document.head.append(link)
      await loaded
      const root = document.querySelector<HTMLElement>('#storybook-root')
      const panel = document.createElement('div')
      panel.style.cssText = `width:32px;height:32px;font-family:Brand;background-image:url("${backdrop}")`
      panel.textContent = 'Brand'
      const img = document.createElement('img')
      img.src = credentialImage
      img.alt = ''
      root?.append(panel, img)

      const feedback = await import(/* @vite-ignore */ modulePath)
      const capture = feedback.createFeedbackCapture()
      const release = capture.install()
      try {
        const shot = feedback.captureFeedbackScreenshot()
        const own = fetch(appRequest)
        console.error('Week grid failed to render')
        await Promise.all([shot, own])
        return capture.snapshot() as CapturedContext
      } finally {
        release()
      }
    },
    {
      modulePath: FEEDBACK_MODULE,
      backdrop: BACKDROP,
      sheet: SHEET,
      credentialImage: CREDENTIAL_IMAGE,
      appRequest: APP_REQUEST,
    },
  )

  const paths = context.network.map((entry) => entry.path)
  const messages = context.console.map((entry) => entry.message)
  expect(paths).toContain(APP_REQUEST)
  expect(paths.filter((path) => path.includes('/private/'))).toEqual([])
  expect(messages).toContain('Week grid failed to render')
  expect(messages.filter((message) => message.includes(PRIVATE_HOST))).toEqual([])
  expect(messages.filter((message) => /remote css|CSS rules/.test(message))).toEqual([])
})

/*
 * #334: a cross-origin sheet that loads after the screenshot opened its window (here: while
 * html-to-image is held cloning a `<video>` poster) is still html-to-image's own fetch, so it
 * stays out of the network buffer. The sheet is appended after `captureFeedbackScreenshot()` has
 * opened the window, and the poster is released only once the sheet has loaded.
 */
const LATE_SHEET = 'https://fonts.example.test/private/late-334.css'
const POSTER = 'https://cdn.example.test/private/poster-334.png'
// A 1x1 transparent PNG, so the poster decodes and the clone goes on.
const PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

test('a stylesheet that loads mid-capture stays out of the capture too', async ({ page }) => {
  let releasePoster: () => void = () => undefined
  const sheetLoaded = new Promise<void>((resolve) => {
    releasePoster = resolve
  })
  await page.exposeFunction('releasePoster334', () => releasePoster())
  let sheetRequests = 0
  await page.route(
    (url) => url.href.startsWith(POSTER),
    async (route) => {
      await sheetLoaded
      await route.fulfill({ contentType: 'image/png', body: PIXEL_PNG })
    },
  )
  await page.route(LATE_SHEET, (route) => {
    sheetRequests += 1
    return route.fulfill({
      contentType: 'text/css',
      headers: { 'access-control-allow-origin': '*' },
      body: '.late-334 { color: inherit; }',
    })
  })
  await openStory(page, STORY)

  const result = await page.evaluate(
    async ({ modulePath, sheet, poster }) => {
      const video = document.createElement('video')
      video.poster = poster
      video.width = 1
      video.height = 1
      document.querySelector('#storybook-root')?.append(video)

      const feedback = await import(/* @vite-ignore */ modulePath)
      const capture = feedback.createFeedbackCapture()
      const release = capture.install()
      try {
        // Opens the window now, before the sheet exists.
        const shot = feedback.captureFeedbackScreenshot()
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet
        const loaded = new Promise((resolve) => {
          link.onload = resolve
          link.onerror = resolve
        })
        document.head.append(link)
        await loaded
        const sheetLoadedAfterOpen = Array.from(document.styleSheets).some(
          (entry) => entry.href === sheet,
        )
        await (window as unknown as { releasePoster334: () => Promise<void> }).releasePoster334()
        await shot
        return { context: capture.snapshot() as CapturedContext, sheetLoadedAfterOpen }
      } finally {
        release()
      }
    },
    { modulePath: FEEDBACK_MODULE, sheet: LATE_SHEET, poster: POSTER },
  )

  expect(result.sheetLoadedAfterOpen).toBe(true)
  // Once by the `<link>`, once by html-to-image (routing turns the HTTP cache off).
  expect(sheetRequests).toBe(2)
  const paths = result.context.network.map((entry) => entry.path)
  expect(paths.filter((path) => path.includes('/private/'))).toEqual([])
})
