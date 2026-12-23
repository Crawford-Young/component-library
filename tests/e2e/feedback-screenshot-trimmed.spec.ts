import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * The screenshot copies a trimmed list of style properties. The picture has to equal the one taken
 * with every property, which needs real layout and canvas rendering.
 */
const MODULE = '/src/components/ui/feedback-widget/screenshot.ts'
// A dense page, and a chart whose svg children take their colours from `var()`.
const STORIES = ['data-weekcalendarview--dense-week', 'display-trendchart--default']

async function capture(page: Page, story: string, allProperties: boolean): Promise<string> {
  await openStory(page, story)
  const source = await (await page.request.get(MODULE)).text()
  // The exact URL the module imports, so both share one instance of the library.
  const library = /import\("([^"]*html-to-image[^"]*)"\)/.exec(source)?.[1]
  expect(library).toBeDefined()
  return page.evaluate(
    async ({ module, library, allProperties }) => {
      if (allProperties) {
        // html-to-image keeps the first property list it sees: with none given, every property.
        const { toSvg } = (await import(/* @vite-ignore */ library)) as {
          toSvg: (node: Node) => Promise<string>
        }
        await toSvg(document.createElement('div'))
      }
      const { captureFeedbackScreenshot } = (await import(/* @vite-ignore */ module)) as {
        captureFeedbackScreenshot: () => Promise<string>
      }
      // The first capture fixes which array the library holds; the chart added after it needs a
      // custom property that capture had no use for.
      await captureFeedbackScreenshot()
      document.body.insertAdjacentHTML(
        'afterbegin',
        '<svg width="40" height="40" style="position:fixed;top:0;left:0;z-index:999">' +
          '<rect width="40" height="40" fill="rgb(var(--chart-6))"/></svg>',
      )
      return captureFeedbackScreenshot()
    },
    { module: MODULE, library: library as string, allProperties },
  )
}

for (const story of STORIES) {
  test(`the trimmed screenshot of ${story} equals the full one`, async ({ page }) => {
    const full = await capture(page, story, true)
    const trimmed = await capture(page, story, false)

    expect(trimmed.startsWith('data:image/png')).toBe(true)
    expect(trimmed === full).toBe(true)
  })
}
