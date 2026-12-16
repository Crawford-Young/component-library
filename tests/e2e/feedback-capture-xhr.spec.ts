import { expect, test } from '@playwright/test'
import { openStory } from './story'

/*
 * #490: Chromium fires `loadstart` inside `send()`, so an XHR re-opened from a loadstart listener
 * is re-opened before the native send returns. The request it cancelled must be recorded as
 * cancelled (status null), never finished by the next request's loadend, and a send nested in that
 * listener is the request the XHR then makes. happy-dom has no real send, so only Chromium shows
 * the event order.
 */
const STORY = 'feedback-feedbackwidget--default'
// Served by the Storybook dev server, so the test imports the module the story runs.
const FEEDBACK_MODULE = '/src/components/ui/feedback-widget/index.ts'
const PREFIX = '/feedback-490'

interface CapturedNetwork {
  readonly network: readonly {
    readonly path: string
    readonly status: number | null
    readonly errorBody?: string
  }[]
}

test('an XHR re-opened from loadstart records the cancelled request and the new one', async ({
  page,
}) => {
  await page.route(`**${PREFIX}/**`, (route) => {
    const failed = route.request().url().endsWith('/ls2')
    return route.fulfill({
      status: failed ? 500 : 404,
      contentType: 'text/plain',
      body: failed ? 'second failed' : 'missing',
    })
  })
  await openStory(page, STORY)

  const context = await page.evaluate(
    async ({ modulePath, prefix }) => {
      /**
       * Resolves on the XHR's loadend once DONE. Called after the send, so its listener runs after
       * the capture's: the browser runs the awaiting code between listeners.
       */
      const loaded = (xhr: XMLHttpRequest): Promise<void> =>
        new Promise((resolve) => {
          xhr.addEventListener('loadend', () => {
            if (xhr.readyState === XMLHttpRequest.DONE) resolve()
          })
        })
      /** Runs `listener` on the XHR's first loadstart only (a nested send fires another). */
      const onFirstLoadstart = (xhr: XMLHttpRequest, listener: () => void): void => {
        let ran = false
        xhr.addEventListener('loadstart', () => {
          if (ran) return
          ran = true
          listener()
        })
      }

      const feedback = await import(/* @vite-ignore */ modulePath)
      const capture = feedback.createFeedbackCapture()
      const release = capture.install()
      try {
        // Re-opened and sent again inside the outer send's loadstart.
        const nested = new XMLHttpRequest()
        onFirstLoadstart(nested, () => {
          nested.open('GET', `${prefix}/ls2`)
          nested.send()
        })
        nested.open('GET', `${prefix}/ls1`)
        nested.send()
        await loaded(nested)

        // Re-opened inside loadstart, sent once the outer send returned.
        const later = new XMLHttpRequest()
        onFirstLoadstart(later, () => later.open('GET', `${prefix}/later2`))
        later.open('GET', `${prefix}/later1`)
        later.send()
        later.send()
        await loaded(later)

        return capture.snapshot() as CapturedNetwork
      } finally {
        release()
      }
    },
    { modulePath: FEEDBACK_MODULE, prefix: PREFIX },
  )

  expect(context.network.map(({ path, status, errorBody }) => [path, status, errorBody])).toEqual([
    [`${PREFIX}/ls1`, null, 'network error'],
    [`${PREFIX}/ls2`, 500, 'second failed'],
    [`${PREFIX}/later1`, null, 'network error'],
    [`${PREFIX}/later2`, 404, 'missing'],
  ])
})
