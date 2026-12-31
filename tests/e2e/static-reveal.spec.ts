import { expect, test, type Browser } from '@playwright/test'
import { STATIC_REVEAL } from '../../src/lib/static-reveal'
import { compileTailwind } from '../unit/compile-tailwind'

/*
 * #649: ScrollReveal, StaggerReveal and SplitText are server-rendered in framer's hidden state,
 * as inline styles. Until the page hydrates (or for ever, with scripting off) only CSS can show
 * the content, so this reads the computed style of that markup with no component code running.
 */

interface Shown {
  readonly opacity: string
  readonly transform: string
}

async function readServerMarkup(
  browser: Browser,
  options: { reducedMotion: 'reduce' | 'no-preference'; javaScriptEnabled: boolean },
  media: 'screen' | 'print' = 'screen',
): Promise<Shown> {
  const css = await compileTailwind(
    `@import 'tailwindcss' source(none);\n@source inline("${STATIC_REVEAL}");`,
  )
  const context = await browser.newContext(options)
  const page = await context.newPage()
  await page.emulateMedia({ media })
  await page.setContent(
    `<style>${css.toString()}</style><p class="${STATIC_REVEAL}" style="opacity:0;transform:translateY(16px)">text</p>`,
  )
  const shown = await page.locator('p').evaluate((el) => {
    const style = getComputedStyle(el)
    return { opacity: style.opacity, transform: style.transform }
  })
  await context.close()
  return shown
}

test('server markup is shown before hydration under reduced motion', async ({ browser }) => {
  expect(
    await readServerMarkup(browser, { reducedMotion: 'reduce', javaScriptEnabled: true }),
  ).toEqual({ opacity: '1', transform: 'none' })
})

test('server markup is shown where scripting is off', async ({ browser }) => {
  expect(
    await readServerMarkup(browser, { reducedMotion: 'no-preference', javaScriptEnabled: false }),
  ).toEqual({ opacity: '1', transform: 'none' })
})

test('content not yet revealed is shown in print', async ({ browser }) => {
  expect(
    await readServerMarkup(
      browser,
      { reducedMotion: 'no-preference', javaScriptEnabled: true },
      'print',
    ),
  ).toEqual({ opacity: '1', transform: 'none' })
})

test('server markup stays hidden for the reveal otherwise', async ({ browser }) => {
  expect(
    await readServerMarkup(browser, { reducedMotion: 'no-preference', javaScriptEnabled: true }),
  ).toEqual({ opacity: '0', transform: 'matrix(1, 0, 0, 1, 0, 16)' })
})
