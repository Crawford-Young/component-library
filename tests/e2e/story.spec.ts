import { expect, test } from '@playwright/test'
import { openStory, STORY_TIMEOUT_MS, type StorybookPreviewWindow } from './story'

/*
 * #474: `openStory` fails at once, with Storybook's own error text, when the preview shows its
 * error display, and returns only once the preview's current render has finished, not as soon as
 * the story root has a first child (that appears mid-render, before Storybook's completing phase).
 * The render is matched by story id, so an id carrying a URL query is refused rather than timed out.
 */

/** A story id the index doesn't have: the preview shows "Couldn't find story matching …". */
const MISSING = 'nope--no-such-story'
/** Any real story: the readiness wait holds for every spec that opens one. */
const REAL = 'inputs-button--default'
/**
 * "At once": well inside the render timeout a missing story would otherwise wait out. Timed after a
 * warm-up open of a real story, so a cold dev server's first compile isn't counted.
 */
const FAIL_FAST_MS = STORY_TIMEOUT_MS / 3
/**
 * A finite animation (ms) running from page load: Storybook's completing phase waits for running
 * animations, so the story root has its child well before the render finishes.
 */
const HOLD_MS = 2_000

test('a story the preview cannot render fails at once with its error text', async ({ page }) => {
  await openStory(page, REAL)
  const started = Date.now()
  const error = await openStory(page, MISSING).then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(Error)
  expect((error as Error).message).toContain(`Couldn't find story matching '${MISSING}'`)
  expect(Date.now() - started).toBeLessThan(FAIL_FAST_MS)
})

test('a story opens once its current render has finished', async ({ page }) => {
  await page.addInitScript((duration) => {
    document.addEventListener('DOMContentLoaded', () => {
      document.documentElement.animate([{ opacity: 1 }, { opacity: 1 }], { duration })
    })
  }, HOLD_MS)
  await openStory(page, REAL)
  const render = await page.evaluate(() => {
    const preview = (window as StorybookPreviewWindow).__STORYBOOK_PREVIEW__
    return { id: preview?.currentRender?.id, phase: preview?.currentRender?.phase }
  })
  expect(render).toEqual({ id: REAL, phase: 'finished' })
})

test('a story id carrying a query is refused at once, naming the option to use', async ({
  page,
}) => {
  const started = Date.now()
  await expect(openStory(page, `${REAL}&args=size:lg`)).rejects.toThrow('pass it as `query`')
  expect(Date.now() - started).toBeLessThan(FAIL_FAST_MS)
})
