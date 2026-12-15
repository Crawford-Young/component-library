import type { Page } from '@playwright/test'

/*
 * One place to open a story and wait for it to render (#469): the readiness wait was copied into
 * every spec. A story is ready once Storybook shows its root with something rendered in it.
 */

/** The story root, shown, with something rendered in it. */
export const STORY_READY = '#storybook-root:not([hidden]) > *'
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

/** Opens story `id` in the preview iframe and waits for it to render. */
export async function openStory(
  page: Page,
  id: string,
  { background, query = '' }: OpenStoryOptions = {},
): Promise<void> {
  const globals = background === undefined ? '' : `&globals=backgrounds.value:!hex(${background})`
  await page.goto(`/iframe.html?id=${id}&viewMode=story${globals}${query}`)
  await page.waitForSelector(STORY_READY, { timeout: STORY_TIMEOUT_MS })
}
