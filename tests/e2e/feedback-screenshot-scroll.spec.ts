import { expect, test, type Page } from '@playwright/test'
import { openStory } from './story'

/*
 * html-to-image clones no scroll positions, so a scrolled inner container came out showing its top.
 * Each case builds a page of flat colour bands, scrolls parts of it, and compares the capture with
 * a real screenshot of the same page. Real layout and rendering, which happy-dom cannot do.
 */
// Playwright hides scrollbars by default, which no picture of a desktop page can match: with them
// drawn, their gutters and thumbs are compared too.
test.use({
  launchOptions: async ({ launchOptions }, provide) => {
    await provide({ ...launchOptions, ignoreDefaultArgs: ['--hide-scrollbars'] })
  },
})

const MODULE = '/src/components/ui/feedback-widget/screenshot.ts'
const STORY = 'feedback-feedbackwidget--default'
const VIEWPORT = { width: 800, height: 600 }
const THEMES = { dark: '09090b', light: 'ffffff' } as const
// Per channel, for the antialiased edges between bands.
const CHANNEL_SLACK = 8
const MAX_DIFFERENT_SHARE = 0.002
// Two scroll positions of the same page differ in far more than the share allowed above.
const MIN_MOVED_SHARE = 0.01

const BAND_HEIGHT = 40
const PALETTE = ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#7f8c8d']

/** Bands of `width`, each with a column mark that moves with the band, so both axes can be read. */
function bands(count: number, width = '100%', css = ''): string {
  return Array.from({ length: count }, (_, index) => {
    const color = PALETTE[index % PALETTE.length]
    const mark = `margin-left:${(index * 53) % 500}px;width:30px;height:20px;background:#fff`
    return (
      `<div style="flex:none;height:${BAND_HEIGHT}px;width:${width};background:${color};${css}">` +
      `<div style="${mark}"></div></div>`
    )
  }).join('')
}

const STICKY = `<div style="position:sticky;top:0;z-index:1;flex:none;height:30px;background:#000"></div>`
const FILL = 'height:100%;box-sizing:border-box;'

const HANGING_URL = '/image-that-never-answers.png'
const FONT_URL = '/web-font-for-this-spec.woff2'
const WEB_FONT = `@font-face { font-family: Spec; src: url(${FONT_URL}) } body { font-family: Spec }`

interface Case {
  readonly html: string
  /** In the page's own stylesheet, which html-to-image does not copy. */
  readonly css?: string
  /** `[left, top]` for each `data-scroll` element, in document order. */
  readonly scroll: readonly (readonly [number, number])[]
  /** The picture differs before anything is scrolled, for a reason this spec is not about. */
  readonly scrolledOnly?: boolean
}

const CASES: Readonly<Record<string, Case>> = {
  'a main with a sticky header and an absolute child': {
    html:
      `<div style="display:flex;height:100%"><nav style="width:120px;background:#34495e"></nav>` +
      `<main data-scroll style="position:relative;flex:1;overflow:auto;padding:12px;` +
      `background:rgb(var(--background))">${STICKY}${bands(40)}` +
      `<div style="position:absolute;top:700px;right:20px;width:90px;height:90px;background:#ff0"></div>` +
      `<div style="position:fixed;right:0;bottom:0;width:50px;height:50px;background:#0ff"></div>` +
      `</main></div>`,
    scroll: [[0, 517]],
  },
  'a scroller inside a scrolled one': {
    html:
      `<div data-scroll style="${FILL}overflow:auto">${bands(12)}` +
      `<div data-scroll style="height:200px;margin:20px;border:4px solid #000;overflow:auto">` +
      `${STICKY}${bands(20)}</div>${bands(20)}</div>`,
    scroll: [
      [0, 300],
      [0, 333],
    ],
  },
  'a horizontally scrolled strip': {
    html:
      `<div data-scroll style="height:300px;overflow-x:auto;overflow-y:hidden">` +
      `${bands(7, '2000px')}</div>`,
    scroll: [[430, 0]],
  },
  'a flex column that is no containing block, sticky first': {
    html:
      `<div data-scroll style="${FILL}display:flex;flex-direction:column;gap:7px;overflow:auto">` +
      `${STICKY}${bands(40)}</div>`,
    scroll: [[0, 777]],
  },
  'a grid scrolled on both axes': {
    html:
      `<div data-scroll style="${FILL}display:grid;grid-template-columns:900px 900px;gap:9px;` +
      `overflow:auto">${bands(60)}</div>`,
    scroll: [[350, 410]],
  },
  'a clipped box scrolled by script': {
    html: `<div data-scroll style="height:250px;overflow:hidden">${bands(20)}</div>`,
    scroll: [[0, 222]],
  },
  'a right-to-left scroller': {
    html:
      `<div data-scroll dir="rtl" style="height:300px;padding:10px;overflow:auto">` +
      `${bands(20, '1500px')}</div>`,
    scroll: [[-240, 130]],
  },
  'a snap carousel': {
    html:
      `<div data-scroll style="height:200px;display:flex;overflow:auto;` +
      `scroll-snap-type:x mandatory;scroll-padding:0 30px">` +
      `${bands(20, '300px', 'height:200px;scroll-snap-align:center')}</div>`,
    scroll: [[950, 0]],
  },
  'a block with a leading pseudo-element': {
    css: '.led::before { content: ""; display: block; height: 33px; background: #0f0 }',
    html:
      `<div data-scroll class="led" style="height:300px;overflow:auto">` +
      `${STICKY}${bands(20)}</div>`,
    scroll: [[0, 290]],
  },
  // html-to-image copies a `<style>` in the body, so its rules count the siblings of the clone.
  'a box whose own rules cover its first child': {
    html:
      `<style>.own > * { background: #f39c12 !important }` +
      `.own > :first-child { background: #000 !important }</style>` +
      `<div data-scroll class="own" style="height:300px;overflow:auto">${bands(20)}</div>`,
    scroll: [[0, 15]],
  },
  'a box whose own rules cover a child after hidden and empty ones': {
    html:
      `<style>.own > * { background: #f39c12 !important }` +
      `.own > :nth-child(3) { background: #000 !important }</style>` +
      `<div data-scroll class="own" style="height:300px;overflow:auto">` +
      `<div style="display:none"></div><div></div>${bands(20)}</div>`,
    scroll: [[0, 15]],
  },
  // html-to-image embeds the font in front of the page's own elements.
  'the second of two boxes on a page with a web font': {
    css: WEB_FONT,
    html:
      `<div style="height:200px;overflow:auto">${bands(9)}</div>` +
      `<div data-scroll style="height:300px;overflow:auto">${STICKY}${bands(20)}</div>`,
    scroll: [[0, 190]],
  },
  // Each would make the capture fail, hang or take seconds if it were copied.
  'a box after many kinds of hidden element, under a sibling rule': {
    html:
      `<style>.own + .own { background: #f39c12 }.own:first-of-type { background: #000 }</style>` +
      `<video style="display:none"></video>` +
      `<div style="display:none" x-on:click="a" @click.outside="b"><o:p>a</o:p></div>` +
      `<img style="display:none" src="${HANGING_URL}">` +
      `<input type="hidden" value="&#1;">` +
      `${'<p style="display:none">a</p>'.repeat(4500)}` +
      `<div class="own"></div><div data-scroll class="own" style="height:300px;overflow:auto">` +
      `${bands(20)}</div>`,
    scroll: [[0, 190]],
  },
  'a page body that scrolls itself': {
    css:
      'html { height: 100%; overflow: hidden }' +
      'body { height: 100%; box-sizing: border-box; margin: 0; padding: 12px; overflow: auto }',
    html: `${STICKY}${bands(40)}`,
    scroll: [[0, 480]],
    scrolledOnly: true,
  },
  'a scroller whose scrollbar the page hides': {
    css: '.bare::-webkit-scrollbar { display: none }',
    html: `<div data-scroll class="bare" style="height:300px;overflow:auto">${STICKY}${bands(20)}</div>`,
    scroll: [[0, 190]],
    scrolledOnly: true,
  },
  'a content-box scroller': {
    html:
      `<div data-scroll style="box-sizing:content-box;width:400px;height:300px;padding:10px;` +
      `border:5px solid #000;overflow:auto">${bands(20)}</div>`,
    scroll: [[0, 260]],
    scrolledOnly: true,
  },
}

async function openPage(page: Page, { html, css }: Case, background: string): Promise<void> {
  await page.route(`**${HANGING_URL}*`, () => undefined)
  // Any bytes do: the font only has to be embedded.
  await page.route(`**${FONT_URL}*`, (route) => route.fulfill({ body: 'x' }))
  await page.setViewportSize(VIEWPORT)
  await openStory(page, STORY, { background })
  await page.evaluate(
    ({ markup, rules }) => {
      document.body.className = ''
      document.body.innerHTML = markup
      const sheet = document.head.appendChild(document.createElement('style'))
      sheet.textContent = `html, body { height: 100%; margin: 0; padding: 0 } ${rules}`
      // With nothing marked, the page body is what scrolls.
      if (!document.querySelector('[data-scroll]')) document.body.dataset.scroll = ''
    },
    { markup: html, rules: css ?? '' },
  )
}

/** Scrolls the marked elements, and checks each one really moved. */
async function scrollMarked(page: Page, positions: Case['scroll']): Promise<void> {
  const reached = await page.evaluate(
    (targets) =>
      Array.from(document.querySelectorAll('[data-scroll]'), (element, index) => {
        element.scrollTo({ left: targets[index][0], top: targets[index][1], behavior: 'instant' })
        return element.scrollTop !== 0 || element.scrollLeft !== 0
      }),
    positions,
  )
  expect(reached).toEqual(positions.map(() => true))
}

/** Captures the page, and checks that doing so changed nothing on it and scrolled nothing. */
async function capture(page: Page): Promise<string> {
  const { png, touched } = await page.evaluate(async (module) => {
    const { captureFeedbackScreenshot } = (await import(/* @vite-ignore */ module)) as {
      captureFeedbackScreenshot: () => Promise<string>
    }
    const touched: string[] = []
    const observer = new MutationObserver((records) =>
      touched.push(...records.map((record) => record.type)),
    )
    observer.observe(document.body, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    })
    const onScroll = (): number => touched.push('scroll')
    document.addEventListener('scroll', onScroll, true)
    const png = await captureFeedbackScreenshot()
    document.removeEventListener('scroll', onScroll, true)
    observer.disconnect()
    return { png, touched }
  }, MODULE)
  expect(touched).toEqual([])
  return png
}

/** The share of pixels that differ between two pictures of the same size. */
async function differentShare(page: Page, first: string, second: string): Promise<number> {
  return page.evaluate(
    async ({ urls, slack }) => {
      const [a, b] = await Promise.all(
        urls.map(async (url) => {
          const image = new Image()
          image.src = url
          await image.decode()
          const canvas = document.createElement('canvas')
          canvas.width = image.naturalWidth
          canvas.height = image.naturalHeight
          const context = canvas.getContext('2d')
          if (context === null) throw new Error('no 2d context')
          context.drawImage(image, 0, 0)
          return context.getImageData(0, 0, canvas.width, canvas.height)
        }),
      )
      if (a.width !== b.width || a.height !== b.height) throw new Error('sizes differ')
      let different = 0
      for (let pixel = 0; pixel < a.data.length; pixel += 4) {
        const differs = [0, 1, 2, 3].some(
          (channel) => Math.abs(a.data[pixel + channel] - b.data[pixel + channel]) > slack,
        )
        if (differs) different++
      }
      return different / (a.width * a.height)
    },
    { urls: [first, second], slack: CHANNEL_SLACK },
  )
}

async function pageShot(page: Page): Promise<string> {
  return `data:image/png;base64,${(await page.screenshot()).toString('base64')}`
}

for (const [theme, background] of Object.entries(THEMES)) {
  test.describe(`${theme} theme`, () => {
    for (const [name, example] of Object.entries(CASES)) {
      test(`the screenshot shows ${name} where it is scrolled to`, async ({ page }) => {
        const { scroll, scrolledOnly = false } = example
        await openPage(page, example, background)
        const top = await pageShot(page)
        // Unscrolled first: the picture has to match before anything moves too.
        if (!scrolledOnly) {
          expect(await differentShare(page, await capture(page), top)).toBeLessThan(
            MAX_DIFFERENT_SHARE,
          )
        }

        await scrollMarked(page, scroll)
        const scrolled = await pageShot(page)
        expect(await differentShare(page, scrolled, top)).toBeGreaterThan(MIN_MOVED_SHARE)
        expect(await differentShare(page, await capture(page), scrolled)).toBeLessThan(
          MAX_DIFFERENT_SHARE,
        )
      })
    }
  })
}
