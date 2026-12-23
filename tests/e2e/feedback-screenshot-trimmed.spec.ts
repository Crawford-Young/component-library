import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * The screenshot copies a trimmed list of style properties. The picture has to equal the one taken
 * with every property, which needs real layout and canvas rendering.
 */
const MODULE = '/src/components/ui/feedback-widget/screenshot.ts'
// A dense page, and a chart whose svg children take their colours from `var()`.
const STORIES = ['data-weekcalendarview--dense-week', 'display-trendchart--default']

interface Capture {
  readonly png: string
  /** Whether the clone read `cursor`, which only the full list holds. */
  readonly readCursor: boolean
}

async function capture(page: Page, story: string, allProperties: boolean): Promise<Capture> {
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
      // The second chart reads its colour through a wrapper's inline alias.
      document.body.insertAdjacentHTML(
        'afterbegin',
        '<svg width="40" height="40" style="position:fixed;top:0;left:0;z-index:999">' +
          '<rect width="40" height="40" fill="rgb(var(--chart-6))"/></svg>' +
          '<div style="--series:rgb(var(--chart-5));position:fixed;top:0;left:40px;z-index:999">' +
          '<svg width="40" height="40"><rect width="40" height="40" fill="var(--series)"/></svg>' +
          '</div>',
      )
      let readCursor = false
      const read = CSSStyleDeclaration.prototype.getPropertyValue
      CSSStyleDeclaration.prototype.getPropertyValue = function (name: string): string {
        if (name === 'cursor') readCursor = true
        return read.call(this, name)
      }
      return { png: await captureFeedbackScreenshot(), readCursor }
    },
    { module: MODULE, library: library as string, allProperties },
  )
}

for (const story of STORIES) {
  test(`the trimmed screenshot of ${story} equals the full one`, async ({ page }) => {
    // Four full-page captures, slow on a busy machine.
    test.slow()
    // The calendar's time line moves each minute, which can fall between the two pictures.
    await page.clock.setFixedTime(new Date())
    const full = await capture(page, story, true)
    const trimmed = await capture(page, story, false)

    expect(full.readCursor).toBe(true)
    expect(trimmed.readCursor).toBe(false)
    expect(trimmed.png.startsWith('data:image/png')).toBe(true)
    expect(trimmed.png === full.png).toBe(true)
  })
}
