import type { Page } from '@playwright/test'

/*
 * One place to open a story and wait for it to render (#469): the readiness wait was copied into
 * every spec. A story is ready once Storybook's preview has finished its current render of that
 * story, with the root shown and something rendered in it (#474: the root's first child appears
 * mid-render, before the completing phase that waits for animations). A story that fails shows the
 * preview's error display instead, and `openStory` throws its text at once rather than waiting out
 * the timeout.
 */

/** The story root, shown, with something rendered in it. */
const STORY_READY = '#storybook-root:not([hidden]) > *'
/** The body class Storybook 10's preview (`WebView`) sets while it shows its error display. */
const ERROR_DISPLAY = 'sb-show-errordisplay'
/** The render phase a story ends in, success or not, after `completed` and `afterEach`. */
const FINISHED = 'finished'

/** Storybook 10's preview, which sets `window.__STORYBOOK_PREVIEW__`, and its current render. */
export interface StorybookPreviewWindow {
  readonly __STORYBOOK_PREVIEW__?: {
    readonly currentRender?: { readonly id: string; readonly phase?: string }
  }
}
/** How long (ms) a story gets to render. */
export const STORY_TIMEOUT_MS = 15_000

export interface OpenStoryOptions {
  /**
   * The backgrounds global's hex, without `#` (`09090b` dark, `ffffff` light): the preview sets the
   * theme from it. Absent, the URL carries no global and the story's own default applies.
   */
  readonly background?: string
  /** Query appended to the URL after the id, view mode and background (e.g. `&args=hourCount:14`). */
  readonly query?: string
}

/**
 * Opens story `id` in the preview iframe and waits for its render to finish; throws Storybook's
 * error text if the preview shows its error display instead.
 */
export async function openStory(
  page: Page,
  id: string,
  { background, query = '' }: OpenStoryOptions = {},
): Promise<void> {
  // The render is matched by id, so a query in the id would wait out the timeout.
  if (id.includes('&')) throw new Error(`Story id ${id} carries a query: pass it as \`query\``)
  const globals = background === undefined ? '' : `&globals=backgrounds.value:!hex(${background})`
  await page.goto(`/iframe.html?id=${id}&viewMode=story${globals}${query}`)
  const outcome = await page.waitForFunction(
    ({ id, ready, errorDisplay, finished }) => {
      if (document.body.classList.contains(errorDisplay)) {
        const text = (selector: string): string =>
          document.querySelector(selector)?.textContent ?? ''
        return { error: `${text('#error-message')}\n${text('#error-stack')}`.trim() }
      }
      const render = (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__?.currentRender
      return (
        render?.id === id && render.phase === finished && document.querySelector(ready) !== null
      )
    },
    { id, ready: STORY_READY, errorDisplay: ERROR_DISPLAY, finished: FINISHED },
    { timeout: STORY_TIMEOUT_MS },
  )
  const result = (await outcome.jsonValue()) as true | { readonly error: string }
  if (result !== true) throw new Error(`Story ${id} failed to render: ${result.error}`)
}
