import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { toSvg } = vi.hoisted(() => ({ toSvg: vi.fn() }))
vi.mock('html-to-image', () => ({ toSvg }))

import {
  SCREENSHOT_FETCH_INIT,
  createFeedbackCapture,
  openScreenshotWindow,
  type FeedbackCaptureTarget,
} from './capture'
import { FEEDBACK_WIDGET_ATTR, captureFeedbackScreenshot } from './screenshot'
import { stubDrawing, svgOf, type DrawingStub } from '../../../../tests/mocks/drawing'

interface SvgOptions {
  readonly width?: number
  readonly height?: number
  readonly style?: Record<string, string>
  readonly backgroundColor?: string
  readonly cacheBust: boolean
  readonly filter: (node: Node) => boolean
  readonly imagePlaceholder?: string
  readonly onImageErrorHandler?: () => unknown
  readonly fetchRequestInit?: RequestInit
  readonly includeStyleProperties: string[]
}

const PNG = 'data:image/png;base64,AAAA'
const SVG_WIDTH = 100
const SVG_HEIGHT = 50

const SVG = svgOf('<body style="margin: 0px;"></body>', SVG_WIDTH, SVG_HEIGHT)

let drawing: DrawingStub

beforeEach(() => {
  toSvg.mockReset()
  toSvg.mockResolvedValue(SVG)
  drawing = stubDrawing(PNG)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('captureFeedbackScreenshot', () => {
  function setViewport(values: Record<string, number>): void {
    for (const [key, value] of Object.entries(values)) {
      Object.defineProperty(window, key, { value, configurable: true, writable: true })
    }
  }

  it('renders the visible viewport by default, offset by the scroll position', async () => {
    setViewport({
      innerWidth: 800,
      innerHeight: 600,
      scrollX: 10,
      scrollY: 250,
      devicePixelRatio: 1,
    })

    await expect(captureFeedbackScreenshot()).resolves.toBe(PNG)

    const [node, options] = toSvg.mock.calls[0] as [HTMLElement, SvgOptions]
    expect(node).toBe(document.body)
    expect(options.width).toBe(800)
    expect(options.height).toBe(600)
    // Margins, not a transform: a transform makes the clone the containing block of `position:
    // fixed` elements and they would render at the top of the document, outside the crop.
    expect(options.style?.marginLeft).toBe('-10px')
    expect(options.style?.marginTop).toBe('-250px')
    expect(options.style?.transform).toBeUndefined()
    expect(options.cacheBust).toBe(true)
  })

  it.each([
    [0, 1],
    [1, 1],
    [1.5, 1.5],
    [3, 2],
  ])('uses pixelRatio min(devicePixelRatio %s, 2) = %s', async (dpr, expected) => {
    setViewport({ devicePixelRatio: dpr })

    await captureFeedbackScreenshot()

    expect(drawing.drawings[0]).toMatchObject({
      width: SVG_WIDTH * expected,
      height: SVG_HEIGHT * expected,
    })
  })

  it('renders the whole page body for scope "page"', async () => {
    setViewport({ devicePixelRatio: 3 })

    await captureFeedbackScreenshot(undefined, { scope: 'page' })

    const [node, options] = toSvg.mock.calls[0] as [HTMLElement, SvgOptions]
    expect(node).toBe(document.body)
    expect(options.width).toBeUndefined()
    expect(options.style).toEqual({
      overflow: 'visible',
      overflowX: 'visible',
      overflowY: 'visible',
    })
    expect(drawing.drawings[0]).toMatchObject({ width: SVG_WIDTH * 2, height: SVG_HEIGHT * 2 })
  })

  it('leaves the widget itself out of the picture', async () => {
    await captureFeedbackScreenshot()
    const { filter } = toSvg.mock.calls[0]?.[1] as SvgOptions

    const widget = document.createElement('button')
    widget.setAttribute(FEEDBACK_WIDGET_ATTR, '')
    expect(filter(widget)).toBe(false)
    expect(filter(document.createElement('div'))).toBe(true)
    expect(filter(document.createTextNode('text'))).toBe(true)
  })

  it('draws a failed image blank instead of rejecting the capture', async () => {
    await captureFeedbackScreenshot()
    const options = toSvg.mock.calls[0]?.[1] as SvgOptions

    expect(options.imagePlaceholder).toMatch(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/)
    expect(options.onImageErrorHandler?.()).toBeUndefined()
  })

  it('propagates a rendering failure', async () => {
    toSvg.mockRejectedValue(new Error('tainted canvas'))

    await expect(captureFeedbackScreenshot()).rejects.toThrow('tainted canvas')
  })

  it('rejects with the event when the browser cannot load the SVG', async () => {
    drawing.failToLoad = true

    await expect(captureFeedbackScreenshot()).rejects.toMatchObject({ type: 'error' })
    expect(drawing.drawings).toEqual([])
  })

  it('draws the SVG as it is when nothing is scrolled', async () => {
    await captureFeedbackScreenshot()

    expect(drawing.drawings.map(({ source }) => source)).toEqual([SVG])
  })

  // As html-to-image does: browsers draw nothing on a larger canvas.
  it('scales a page too long for a canvas down to the longest side one can have', async () => {
    setViewport({ devicePixelRatio: 2 })
    toSvg.mockResolvedValue(svgOf('<body></body>', 1024, 16384))

    await captureFeedbackScreenshot(undefined, { scope: 'page' })

    expect(drawing.drawings[0]).toMatchObject({ width: 1024, height: 16384 })
  })
})

describe('captureFeedbackScreenshot — clone overrides', () => {
  afterEach(() => {
    document.body.removeAttribute('data-scroll-locked')
    document.body.removeAttribute('style')
    document.documentElement.removeAttribute('style')
    document.body.replaceChildren()
  })

  it('unclips the cloned body and keeps the live scroll lock in place', async () => {
    document.body.setAttribute('data-scroll-locked', '1')
    let during: string | null = 'unset'
    toSvg.mockImplementation(async () => {
      during = document.body.getAttribute('data-scroll-locked')
      return SVG
    })

    await captureFeedbackScreenshot()

    const style = (toSvg.mock.calls[0]?.[1] as SvgOptions).style
    expect(style).toMatchObject({
      overflow: 'visible',
      overflowX: 'visible',
      overflowY: 'visible',
    })
    expect(during).toBe('1')
    expect(document.body.getAttribute('data-scroll-locked')).toBe('1')
  })

  it("keeps the body's own margins and its laid-out width", async () => {
    Object.defineProperty(window, 'scrollX', { value: 0, configurable: true, writable: true })
    Object.defineProperty(window, 'scrollY', { value: 100, configurable: true, writable: true })
    document.body.style.margin = '8px'
    const rect = vi
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(8, -92, 640, 10))

    try {
      await captureFeedbackScreenshot()
    } finally {
      rect.mockRestore()
    }

    const style = (toSvg.mock.calls[0]?.[1] as SvgOptions).style
    expect(style?.marginLeft).toBe('8px')
    expect(style?.marginTop).toBe('-92px')
    expect(style?.width).toBe('640px')
  })

  it.each<[string, string, string, string | undefined]>([
    ['the root background', 'rgb(1, 2, 3)', 'rgb(4, 5, 6)', 'rgb(1, 2, 3)'],
    ['the body background when the root has none', '', 'rgb(4, 5, 6)', 'rgb(4, 5, 6)'],
    ['no background when neither has one', '', '', undefined],
  ])('fills the viewport shot with %s', async (_, root, body, expected) => {
    document.documentElement.style.backgroundColor = root
    document.body.style.backgroundColor = body

    await captureFeedbackScreenshot()

    const options = toSvg.mock.calls[0]?.[1] as SvgOptions
    expect(options.backgroundColor).toBe(expected)
    expect(drawing.drawings[0].background).toBe(expected)
    expect(options.style?.backgroundColor).toBe(getComputedStyle(document.body).backgroundColor)
  })

  it('keeps the body background over a different root background', async () => {
    document.documentElement.style.backgroundColor = 'rgb(0, 0, 255)'
    document.body.style.backgroundColor = 'rgb(255, 255, 255)'

    await captureFeedbackScreenshot()

    const options = toSvg.mock.calls[0]?.[1] as SvgOptions
    expect(options.backgroundColor).toBe('rgb(0, 0, 255)')
    expect(options.style?.backgroundColor).toBe('rgb(255, 255, 255)')
  })

  it('leaves a scrolled body its overflow and its height, so it can be scrolled there too', async () => {
    document.body.style.height = '420px'
    document.body.scrollTop = 40
    toSvg.mockImplementation(async (_: Node, { filter }: SvgOptions) => {
      filter(document.body)
      return SVG
    })

    try {
      await captureFeedbackScreenshot()
      await captureFeedbackScreenshot(undefined, { scope: 'page' })
    } finally {
      document.body.scrollTop = 0
    }

    const [viewport, page] = toSvg.mock.calls.map((call) => (call[1] as SvgOptions).style)
    expect(viewport?.overflow).toBeUndefined()
    expect(viewport?.height).toBe('420px')
    expect(page).toEqual({})
    for (const { source } of drawing.drawings) {
      expect(decodeURIComponent(source)).toContain('scroll-snap-type:both mandatory')
    }
  })

  it('renders a given root as is, with no overrides', async () => {
    const root = document.createElement('section')

    await captureFeedbackScreenshot(root)

    const [node, options] = toSvg.mock.calls[0] as [HTMLElement, SvgOptions]
    expect(node).toBe(root)
    expect(options.style).toBeUndefined()
    expect(options.width).toBeUndefined()
    expect(options.backgroundColor).toBeUndefined()
  })
})

// html-to-image reads every listed property of every node, so the list and the node set are trimmed
// to what can show in a still picture.
describe('captureFeedbackScreenshot — style properties', () => {
  const live: string[] = []

  beforeEach(() => {
    const real = window.getComputedStyle.bind(window)
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) =>
      element === document.documentElement
        ? (Object.assign([...live], { backgroundColor: '' }) as unknown as CSSStyleDeclaration)
        : real(element, pseudo),
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  async function listed(properties: readonly string[]): Promise<string[]> {
    live.splice(0, live.length, ...properties)
    let during: string[] = []
    toSvg.mockImplementation(async (_: Node, options: SvgOptions) => {
      during = [...options.includeStyleProperties]
      return SVG
    })
    await captureFeedbackScreenshot()
    return during
  }

  it('keeps what can change the picture, unknown properties included, in order', async () => {
    const kept = [
      'color',
      'contain',
      'container-type',
      'perspective',
      'scrollbar-width',
      'scroll-marker-group',
      // A snap container starts at its first snap position, so these move what is painted.
      'scroll-initial-target',
      'scroll-margin-top',
      'scroll-padding-left',
      'scroll-snap-type',
      'view-transition-name',
      'will-change',
      'z-index',
      'a-property-from-the-future',
    ]

    await expect(listed(kept)).resolves.toEqual(kept)
  })

  it.each([
    'animation-name',
    'transition-duration',
    'scroll-behavior',
    'scroll-timeline-name',
    'view-timeline-axis',
    'timeline-scope',
    'timeline-trigger-name',
    'trigger-scope',
    'cursor',
    'pointer-events',
    'touch-action',
    'interest-delay-start',
  ])('leaves out %s, which a still picture cannot show', async (property) => {
    await expect(listed(['color', property])).resolves.toEqual(['color'])
  })

  it.each([
    ['inline-size', 'width'],
    ['min-block-size', 'min-height'],
    ['contain-intrinsic-inline-size', 'contain-intrinsic-width'],
    ['margin-inline-start', 'margin-left'],
    ['padding-block-end', 'padding-bottom'],
    ['inset-inline-end', 'right'],
    ['inset-block-start', 'top'],
    ['border-block-start-color', 'border-top-color'],
    ['border-start-end-radius', 'border-top-right-radius'],
    ['corner-end-start-shape', 'corner-bottom-left-shape'],
    ['overflow-inline', 'overflow-x'],
  ])('leaves out %s only when %s is listed too', async (logical, physical) => {
    await expect(listed([logical, physical])).resolves.toEqual([physical])
    await expect(listed([logical])).resolves.toEqual([logical])
  })

  // The clone keeps inline styles, svg attributes and style elements as written, so their `var()`s
  // resolve against the custom properties copied onto their ancestors.
  it('keeps only the custom properties the clone still refers to', async () => {
    document.body.innerHTML = `
      <svg><rect fill="rgb(var(--chart-1))" style="stroke: var( --ring, var(--fallback))" />
        <foreignObject><div style="color: var(--in-foreign)"></div></foreignObject></svg>
      <style>.a { color: var(--from-style) }</style>
      <div style="--series: rgb(var(--chart-2))"><svg><rect fill="var(--series)" /></svg></div>
      <div title="var(--in-title)"></div>
      <section></section>
      <iframe srcdoc=""></iframe>`
    // happy-dom loads no frame (`srcdoc` keeps it from logging that), so give this one a document.
    const shadow = document.querySelector('section')!.attachShadow({ mode: 'open' })
    shadow.innerHTML = '<svg><rect fill="var(--in-shadow)" /></svg>'
    const framed = document.implementation.createHTMLDocument()
    Object.defineProperty(document.querySelector('iframe'), 'contentDocument', { value: framed })
    framed.body.innerHTML = '<svg><rect fill="var(--in-frame)" /></svg><iframe srcdoc=""></iframe>'
    // Its own window's class in a browser: `instanceof HTMLIFrameElement` is false for it here.
    const inner = framed.querySelector('iframe')!
    Object.setPrototypeOf(inner, HTMLElement.prototype)
    const nested = document.implementation.createHTMLDocument()
    Object.defineProperty(inner, 'contentDocument', { value: nested })
    nested.body.innerHTML = '<svg><rect fill="var(--in-nested-frame)" /></svg>'

    const used = [
      '--chart-1',
      '--ring',
      '--fallback',
      '--in-foreign',
      '--from-style',
      '--chart-2',
      '--in-shadow',
      '--in-frame',
      '--in-nested-frame',
    ]

    await expect(listed([...used, '--in-title', '--tw-shadow'])).resolves.toEqual(used)
  })

  it('reads the inline style of the page body and of a framed one', async () => {
    document.body.setAttribute('style', '--series: rgb(var(--on-body))')
    document.body.innerHTML = '<iframe srcdoc=""></iframe>'
    const framed = document.implementation.createHTMLDocument()
    Object.defineProperty(document.querySelector('iframe'), 'contentDocument', { value: framed })
    framed.body.setAttribute('style', '--series: rgb(var(--on-frame))')

    await expect(listed(['--on-body', '--on-frame', '--unused'])).resolves.toEqual([
      '--on-body',
      '--on-frame',
    ])
    document.body.removeAttribute('style')
  })

  it('skips a cross-origin frame, whose document cannot be read', async () => {
    document.body.innerHTML = '<iframe srcdoc=""></iframe><p style="color: var(--used)"></p>'
    Object.defineProperty(document.querySelector('iframe'), 'contentDocument', { value: null })

    await expect(listed(['--used', '--unused'])).resolves.toEqual(['--used'])
  })

  it.each([
    ['an upper-case VAR()', '<svg><rect fill="VAR(--used)" /></svg>', '--used'],
    ['an escaped name', '<svg><rect fill="var(--c\\.5)" /></svg>', '--c.5'],
    [
      'a style query',
      '<style>@container style(--mode: dark) { a { color: red } }</style>',
      '--mode',
    ],
  ])('keeps a custom property named by %s', async (_, html, name) => {
    document.body.innerHTML = html

    await expect(listed([name, '--unused'])).resolves.toEqual([name])
  })

  // The head's `animation: none` reaches the clone only as a copied value.
  it('keeps the animation properties when the page body carries an animation', async () => {
    document.body.innerHTML = '<style>.a { animation: fade 1s }</style>'

    const kept = ['animation-name', 'scroll-timeline-name', 'timeline-scope', 'view-timeline-axis']
    await expect(listed([...kept, 'transition-duration'])).resolves.toEqual(kept)
  })

  // The library keeps the first array it is given for the life of the page.
  it('refills one array per capture and hands it back whole afterwards', async () => {
    await listed(['color', 'cursor'])
    await listed(['color', 'cursor'])
    const [first, second] = toSvg.mock.calls.map(
      (call) => (call[1] as SvgOptions).includeStyleProperties,
    )

    expect(second).toBe(first)
    expect(first).toEqual(['color', 'cursor'])
  })
})

describe('captureFeedbackScreenshot — hidden elements', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  async function kept(html: string): Promise<boolean> {
    document.body.innerHTML = html
    await captureFeedbackScreenshot()
    const { filter } = toSvg.mock.calls.at(-1)?.[1] as SvgOptions
    return filter(document.body.querySelector('[data-target]')!)
  }

  it('leaves out a display:none element', async () => {
    await expect(kept('<div data-target style="display: none"><p>x</p></div>')).resolves.toBe(false)
  })

  // Without it, `:first-child` would match, and so mask or uncover, another element.
  it.each([
    [':first-child', '.a > :first-child { filter: blur(9px) }', true],
    [':NTH-CHILD, in capitals', '.a > :NTH-CHILD(2) { filter: blur(9px) }', true],
    ['an adjacent sibling', '.b + p { filter: blur(9px) }', true],
    ['a class only', '.b { filter: blur(9px) }', false],
  ])('with rules in the body for %s, keeps a hidden element: %s', async (_, rule, expected) => {
    const html = `<style>${rule}</style><p data-target style="display: none"></p>`
    await expect(kept(html)).resolves.toBe(expected)
  })

  const COUNTING_RULE = '<style>.b + p { filter: blur(9px) }</style>'

  // Copying one can reject (no source, another site's pixels), and so lose the whole picture.
  it.each(['video', 'canvas', 'iframe', 'slot'])(
    'leaves out a hidden <%s> even then',
    async (name) => {
      const html = `${COUNTING_RULE}<${name} data-target style="display: none"></${name}>`
      await expect(kept(html)).resolves.toBe(false)
    },
  )

  it('copies a hidden element it keeps for its place without its contents', async () => {
    document.body.innerHTML = `${COUNTING_RULE}<div style="display: none"><p>x</p></div><p>y</p>`
    const [, hidden, shown] = document.body.children
    const host = shown.appendChild(document.createElement('div'))
    host.style.display = 'none'
    const shadowed = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('p'))
    await captureFeedbackScreenshot()
    const { filter } = toSvg.mock.calls.at(-1)?.[1] as SvgOptions

    expect([hidden, hidden.firstChild!, host, shadowed].map(filter)).toEqual([
      true,
      false,
      true,
      false,
    ])
    expect(filter(shown.firstChild!)).toBe(true)
  })

  it('copies all of a hidden wrapper of a style element, whose rules apply', async () => {
    const html = `${COUNTING_RULE}<div style="display: none"><style data-target></style></div>`
    document.body.innerHTML = html
    await captureFeedbackScreenshot()
    const { filter } = toSvg.mock.calls.at(-1)?.[1] as SvgOptions
    const wrapper = document.body.lastElementChild!

    expect([wrapper, wrapper.firstChild!].map(filter)).toEqual([true, true])
  })

  it.each([
    ['a shown element', '<div data-target></div>'],
    ['an invisible one', '<div data-target style="visibility: hidden"></div>'],
    ['a style element', '<style data-target style="display: none"></style>'],
    ['an svg', '<svg data-target style="display: none"></svg>'],
    ['a wrapper of an svg', '<div data-target style="display: none"><svg></svg></div>'],
    [
      'a wrapper of a style element',
      '<div data-target style="display: none"><style></style></div>',
    ],
    ['a datalist', '<datalist data-target style="display: none"></datalist>'],
    [
      'a wrapper of a datalist',
      '<div data-target style="display: none"><datalist></datalist></div>',
    ],
    ['a picture source', '<picture><source data-target style="display: none" /></picture>'],
    ['an option', '<select><option data-target style="display: none"></option></select>'],
    ['an option group', '<select><optgroup data-target style="display: none"></optgroup></select>'],
    ['a summary', '<details><summary data-target style="display: none"></summary></details>'],
  ])('keeps %s', async (_, html) => {
    await expect(kept(html)).resolves.toBe(true)
  })
})

// html-to-image 1.11.13 (lib/dataurl.js) warns these when an inlined resource fails to load.
const NOT_FOUND_WARN = 'Resource "https://cdn.example.com/avatar.png?1765540800000" not found'
const FETCH_FAILED_WARN =
  'Failed to fetch resource: https://cdn.example.com/font.woff2?1765540800000'

describe('captureFeedbackScreenshot — html-to-image console lines', () => {
  function makeConsoleCapture() {
    const realWarn = vi.fn()
    const realError = vi.fn()
    const target: FeedbackCaptureTarget = { console: { warn: realWarn, error: realError } }
    const capture = createFeedbackCapture({ target })
    const release = capture.install()
    const messages = (): string[] => capture.snapshot().console.map((entry) => entry.message)
    return { target, realWarn, realError, release, messages }
  }

  it("keeps html-to-image's fetched-resource warns out of the capture during a capture", async () => {
    const c = makeConsoleCapture()
    toSvg.mockImplementation(async () => {
      c.target.console.warn(NOT_FOUND_WARN)
      c.target.console.warn(FETCH_FAILED_WARN)
      return SVG
    })

    await captureFeedbackScreenshot()

    expect(c.messages()).toEqual([])
    // The developer's own devtools still show the line, unchanged.
    expect(c.realWarn.mock.calls).toEqual([[NOT_FOUND_WARN], [FETCH_FAILED_WARN]])
    c.release()
  })

  it('ignores a repeated close, so the filter stays on for a window still open', () => {
    const c = makeConsoleCapture()
    const closeFirst = openScreenshotWindow(() => [])
    const closeSecond = openScreenshotWindow(() => [])
    closeFirst()
    closeFirst()

    c.target.console.warn(NOT_FOUND_WARN)
    expect(c.messages()).toEqual([])

    closeSecond()
    c.target.console.warn(NOT_FOUND_WARN)
    expect(c.messages()).toEqual([NOT_FOUND_WARN])
    c.release()
  })

  it('still captures and forwards every other console line during a capture', async () => {
    const c = makeConsoleCapture()
    const detail = { retry: 2 }
    toSvg.mockImplementation(async () => {
      c.target.console.warn('slow frame', detail)
      // Not html-to-image's exact shape (one string argument): kept.
      c.target.console.warn(NOT_FOUND_WARN, detail)
      // html-to-image's warn of a fetch error message, which carries no URL: kept.
      c.target.console.warn('Failed to fetch')
      // Only warn is filtered.
      c.target.console.error(NOT_FOUND_WARN)
      return SVG
    })

    await captureFeedbackScreenshot()

    expect(c.messages()).toEqual([
      'slow frame {"retry":2}',
      `${NOT_FOUND_WARN} {"retry":2}`,
      'Failed to fetch',
      NOT_FOUND_WARN,
    ])
    expect(c.realWarn.mock.calls).toEqual([
      ['slow frame', detail],
      [NOT_FOUND_WARN, detail],
      ['Failed to fetch'],
    ])
    expect(c.realError.mock.calls).toEqual([[NOT_FOUND_WARN]])
    c.release()
  })

  it.each([
    ['resolves', () => toSvg.mockResolvedValue(SVG)],
    ['rejects', () => toSvg.mockRejectedValue(new Error('tainted canvas'))],
    [
      'throws',
      () =>
        toSvg.mockImplementation(() => {
          throw new Error('sync failure')
        }),
    ],
  ])('captures html-to-image-shaped warns again once a capture %s', async (_, arrange) => {
    const c = makeConsoleCapture()
    arrange()

    await captureFeedbackScreenshot().catch(() => undefined)
    c.target.console.warn(NOT_FOUND_WARN)

    expect(c.messages()).toEqual([NOT_FOUND_WARN])
    c.release()
  })

  it('filters until the last of two overlapping captures settles', async () => {
    const c = makeConsoleCapture()
    const settle: ((shot: string) => void)[] = []
    toSvg.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          settle.push(resolve)
        }),
    )

    // Started one after the other: two concurrent first imports race vitest's module mock.
    const first = captureFeedbackScreenshot()
    await vi.waitFor(() => expect(settle).toHaveLength(1))
    const second = captureFeedbackScreenshot()
    await vi.waitFor(() => expect(settle).toHaveLength(2))
    settle[0]?.(SVG)
    await first
    c.target.console.warn(NOT_FOUND_WARN)
    expect(c.messages()).toEqual([])

    settle[1]?.(SVG)
    await second
    c.target.console.warn(NOT_FOUND_WARN)
    expect(c.messages()).toEqual([NOT_FOUND_WARN])
    c.release()
  })

  it("leaves a consumer's later console.warn patch in place and in the chain", async () => {
    const c = makeConsoleCapture()
    const seen: unknown[][] = []
    const captured = c.target.console.warn
    const consumerPatch = (...args: unknown[]): void => {
      seen.push(args)
      captured(...args)
    }
    toSvg.mockImplementation(async () => {
      c.target.console.warn = consumerPatch
      c.target.console.warn(NOT_FOUND_WARN)
      c.target.console.warn('consumer line')
      return SVG
    })

    await captureFeedbackScreenshot()
    c.target.console.warn('after')

    expect(c.target.console.warn).toBe(consumerPatch)
    expect(seen).toEqual([[NOT_FOUND_WARN], ['consumer line'], ['after']])
    expect(c.messages()).toEqual(['consumer line', 'after'])
    expect(c.realWarn.mock.calls).toEqual([[NOT_FOUND_WARN], ['consumer line'], ['after']])
    c.release()
  })
})

// #328: html-to-image 1.11.13 fetches every inlined resource through the global `fetch` (which
// the capture patches), and logs stylesheet failures with `console.error`.
const IMPORT_URL = 'https://fonts.example.com/css2?family=Inter'
const CROSS_ORIGIN_SHEET = 'https://cdn.example.com/theme.css'
const READABLE_SHEET = 'https://app.example.com/app.css'

function makeNetworkCapture() {
  const realFetch = vi.fn(async (..._args: unknown[]) => new Response('', { status: 200 }))
  const realWarn = vi.fn()
  const realError = vi.fn()
  const target: FeedbackCaptureTarget = {
    fetch: realFetch as unknown as typeof fetch,
    console: { warn: realWarn, error: realError },
  }
  const capture = createFeedbackCapture({ target })
  const release = capture.install()
  const appFetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    (target.fetch as typeof fetch)(input, init)
  const paths = (): string[] => capture.snapshot().network.map((entry) => entry.path)
  const messages = (): string[] => capture.snapshot().console.map((entry) => entry.message)
  return { target, realFetch, realWarn, realError, release, appFetch, paths, messages }
}

describe("captureFeedbackScreenshot — html-to-image's own requests", () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'styleSheets')
  })

  it('hands html-to-image a request init it never spreads, the marker the capture skips', async () => {
    await captureFeedbackScreenshot()
    const { fetchRequestInit } = toSvg.mock.calls[0]?.[1] as SvgOptions

    expect(fetchRequestInit).toBeDefined()
    expect(fetchRequestInit).toBe(SCREENSHOT_FETCH_INIT)
    // An empty init: html-to-image's requests go out exactly as with its default (none).
    expect(Object.keys(SCREENSHOT_FETCH_INIT as object)).toEqual([])
    expect(Object.isFrozen(SCREENSHOT_FETCH_INIT)).toBe(true)
  })

  it('leaves marked requests out of the network buffer, unchanged on the wire', async () => {
    const c = makeNetworkCapture()
    const missing = new Response('Not found: /private/avatar.png', { status: 404 })
    c.realFetch.mockResolvedValueOnce(missing)
    const offline = new TypeError('Failed to fetch')
    c.realFetch.mockRejectedValueOnce(offline)

    const url = 'https://cdn.example.com/private/avatar.png?1765540800000'
    await expect(c.appFetch(url, SCREENSHOT_FETCH_INIT)).resolves.toBe(missing)
    await expect(c.appFetch(url, SCREENSHOT_FETCH_INIT)).rejects.toBe(offline)

    expect(c.realFetch.mock.calls).toEqual([
      [url, SCREENSHOT_FETCH_INIT],
      [url, SCREENSHOT_FETCH_INIT],
    ])
    expect(c.realFetch.mock.calls[0]?.[1]).toBe(SCREENSHOT_FETCH_INIT)
    expect(c.paths()).toEqual([])
    c.release()
  })

  it("records the app's own fetches made while a screenshot renders", async () => {
    const c = makeNetworkCapture()
    toSvg.mockImplementation(async () => {
      await c.appFetch('/api/events?week=2026-12-06')
      // Equal to the marker but not it: an app's own empty init is still the app's request.
      await c.appFetch('/api/events', {})
      await c.appFetch(new Request('https://app.example.com/api/sync', { method: 'POST' }))
      await c.appFetch(
        'https://cdn.example.com/private/avatar.png?1765540800000',
        SCREENSHOT_FETCH_INIT,
      )
      return SVG
    })

    await captureFeedbackScreenshot()

    expect(c.paths()).toEqual(['/api/events?week=2026-12-06', '/api/events', '/api/sync'])
    c.release()
  })

  it('leaves out the stylesheets html-to-image fetches without an init, during the capture only', async () => {
    const securityError = (): never => {
      throw new DOMException('Cannot access rules', 'SecurityError')
    }
    Object.defineProperty(document, 'styleSheets', {
      configurable: true,
      value: [
        // A readable sheet: html-to-image fetches its @import rules' hrefs, as written.
        {
          href: null,
          cssRules: [{ type: CSSRule.STYLE_RULE }, { type: CSSRule.IMPORT_RULE, href: IMPORT_URL }],
        },
        // A cross-origin sheet: reading its rules throws, so html-to-image fetches its href.
        {
          href: CROSS_ORIGIN_SHEET,
          get cssRules() {
            return securityError()
          },
        },
        // A readable sheet's own href is never fetched by html-to-image.
        { href: READABLE_SHEET, cssRules: [] },
        // An unreadable sheet without an href is skipped by html-to-image too.
        {
          href: null,
          get cssRules() {
            return securityError()
          },
        },
      ],
    })
    const c = makeNetworkCapture()
    toSvg.mockImplementation(async () => {
      await c.appFetch(IMPORT_URL)
      await c.appFetch(CROSS_ORIGIN_SHEET)
      await c.appFetch(READABLE_SHEET)
      // html-to-image's stylesheet fetch passes no init and a string URL: any other shape is kept.
      await c.appFetch(IMPORT_URL, {})
      await c.appFetch(new URL(CROSS_ORIGIN_SHEET))
      return SVG
    })

    await captureFeedbackScreenshot()
    await c.appFetch(IMPORT_URL)

    expect(c.paths()).toEqual([
      '/app.css',
      '/css2?family=Inter',
      '/theme.css',
      '/css2?family=Inter',
    ])
    c.release()
  })

  it('leaves out a stylesheet that appears after the window opened, during the capture only (#334)', async () => {
    const sheets: object[] = []
    Object.defineProperty(document, 'styleSheets', { configurable: true, get: () => sheets })
    const c = makeNetworkCapture()
    toSvg.mockImplementation(async () => {
      // Loaded while html-to-image was being imported or cloning: absent when the window opened.
      sheets.push(
        {
          href: CROSS_ORIGIN_SHEET,
          get cssRules(): never {
            throw new DOMException('Cannot access rules', 'SecurityError')
          },
        },
        { href: null, cssRules: [{ type: CSSRule.IMPORT_RULE, href: IMPORT_URL }] },
      )
      await c.appFetch(CROSS_ORIGIN_SHEET)
      await c.appFetch(IMPORT_URL)
      return SVG
    })

    await captureFeedbackScreenshot()
    await c.appFetch(CROSS_ORIGIN_SHEET)

    expect(c.realFetch).toHaveBeenCalledTimes(3)
    expect(c.paths()).toEqual(['/theme.css'])
    c.release()
  })

  it('keeps each overlapping window to its own stylesheets until that window closes', async () => {
    const c = makeNetworkCapture()
    const closeFirst = openScreenshotWindow(() => [IMPORT_URL])
    const closeSecond = openScreenshotWindow(() => [CROSS_ORIGIN_SHEET])

    await c.appFetch(IMPORT_URL)
    await c.appFetch(CROSS_ORIGIN_SHEET)
    expect(c.paths()).toEqual([])

    closeFirst()
    closeFirst()
    await c.appFetch(IMPORT_URL)
    await c.appFetch(CROSS_ORIGIN_SHEET)
    expect(c.paths()).toEqual(['/css2?family=Inter'])

    closeSecond()
    await c.appFetch(CROSS_ORIGIN_SHEET)
    expect(c.paths()).toEqual(['/css2?family=Inter', '/theme.css'])
    c.release()
  })

  it('skips the marker in real html-to-image, which passes it to fetch by reference', async () => {
    const actual = await vi.importActual<typeof import('html-to-image')>('html-to-image')
    toSvg.mockImplementation((node: HTMLElement, options: object) => actual.toSvg(node, options))
    const realFetch = vi.fn(
      async (..._args: unknown[]) =>
        new Response(new Blob(['png'], { type: 'image/png' }), { status: 200 }),
    )
    const target = {
      get fetch(): typeof fetch {
        return globalThis.fetch
      },
      set fetch(next: typeof fetch) {
        globalThis.fetch = next
      },
      console: { warn: vi.fn(), error: vi.fn() },
    } satisfies FeedbackCaptureTarget
    vi.stubGlobal('fetch', realFetch)
    const capture = createFeedbackCapture({ target })
    const release = capture.install()
    const root = document.createElement('div')
    root.style.backgroundImage = 'url("https://cdn.example.com/private/backdrop-328.png")'
    document.body.append(root)

    try {
      await captureFeedbackScreenshot(root)
    } finally {
      root.remove()
      release()
      vi.unstubAllGlobals()
    }

    const libraryCall = realFetch.mock.calls.find(([url]) =>
      String(url).startsWith('https://cdn.example.com/private/backdrop-328.png?'),
    )
    expect(libraryCall?.[1]).toBe(SCREENSHOT_FETCH_INIT)
    expect(capture.snapshot().network).toEqual([])
  })
})

// html-to-image 1.11.13 `lib/embed-webfonts.js` :161, :169, :186, :189 and :203 (`es` :96-:135).
const sheetError = new DOMException('Cannot access rules', 'SecurityError')
const LIBRARY_ERRORS: readonly (readonly unknown[])[] = [
  [
    'Error inserting rule from remote css',
    {
      rule: '@font-face { src: url(https://fonts.example.com/inter.woff2) }',
      error: new DOMException('Bad rule', 'SyntaxError'),
    },
  ],
  [
    'Error loading remote css',
    'Error: Resource "https://fonts.example.com/inter.woff2?1765540800000" not found',
  ],
  ['Error loading remote stylesheet', new TypeError('Failed to fetch')],
  ['Error inlining remote css file', sheetError],
  [`Error while reading CSS rules from ${CROSS_ORIGIN_SHEET}`, sheetError],
  ['Error while reading CSS rules from null', sheetError],
]

describe('captureFeedbackScreenshot — html-to-image console.error lines', () => {
  it('keeps them out of the capture during a capture and still logs them', async () => {
    const c = makeNetworkCapture()
    toSvg.mockImplementation(async () => {
      for (const args of LIBRARY_ERRORS) c.target.console.error(...args)
      return SVG
    })

    await captureFeedbackScreenshot()

    expect(c.messages()).toEqual([])
    expect(c.realError.mock.calls).toEqual(LIBRARY_ERRORS)
    c.release()
  })

  it('captures every other error line during a capture, and theirs once it settles', async () => {
    const c = makeNetworkCapture()
    const nearMisses: readonly (readonly unknown[])[] = [
      ['Error loading remote css'],
      ['Error loading remote css', new Error('not a string')],
      ['Error loading remote stylesheet', new TypeError('Failed to fetch'), 'extra'],
      ['Error inlining remote css file'],
      ['Error inserting rule from remote css', { rule: 'a{}' }],
      ['Error inserting rule from remote css', { rule: 'a{}', reason: sheetError }],
      ['Error inserting rule from remote css', { rule: 'a{}', error: sheetError, extra: true }],
      ['Error inserting rule from remote css', { rule: 1, error: sheetError }],
      ['Error inserting rule from remote css', null],
      ['Error inserting rule from remote css', 'a{}'],
      [`App: Error while reading CSS rules from ${CROSS_ORIGIN_SHEET}`, sheetError],
      [new Error('Error loading remote stylesheet'), sheetError],
      ['Week grid failed to render', sheetError],
    ]
    toSvg.mockImplementation(async () => {
      for (const args of nearMisses) c.target.console.error(...args)
      // Only console.error carries these shapes.
      c.target.console.warn('Error loading remote stylesheet', sheetError)
      return SVG
    })

    await captureFeedbackScreenshot()
    c.target.console.error(...(LIBRARY_ERRORS[1] ?? []))

    expect(c.messages()).toHaveLength(nearMisses.length + 2)
    expect(c.messages()[0]).toBe('Error loading remote css')
    expect(c.messages().at(-1)).toMatch(/^Error loading remote css Error: Resource /)
    expect(c.realError).toHaveBeenCalledTimes(nearMisses.length + 1)
    c.release()
  })
})

// Fetch TypeErrors that name the URL (Chromium 158, run here; Gecko's `Window.fetch: ` binding
// prefix, from source), which html-to-image warns as `error.message` alone.
const URL_FETCH_ERRORS = [
  "Failed to execute 'fetch' on 'Window': Request cannot be constructed from a URL that includes credentials: https://user:secret@cdn.example.com/avatar.png?1765540800000",
  "Failed to execute 'fetch' on 'Window': Failed to parse URL from http://[bad/avatar.png?1765540800000",
  'Window.fetch: https://user:secret@cdn.example.com/avatar.png?1765540800000 is an url with embedded credentials.',
]

describe('captureFeedbackScreenshot — fetch error messages html-to-image warns', () => {
  it('leaves out the ones that name a URL and keeps the bare network-failure ones', async () => {
    const c = makeNetworkCapture()
    toSvg.mockImplementation(async () => {
      for (const message of URL_FETCH_ERRORS) c.target.console.warn(message)
      // Chromium, Firefox and Safari network failures: no URL in the message.
      c.target.console.warn('Failed to fetch')
      c.target.console.warn('NetworkError when attempting to fetch resource.')
      c.target.console.warn('Load failed')
      return SVG
    })

    await captureFeedbackScreenshot()

    expect(c.messages()).toEqual([
      'Failed to fetch',
      'NetworkError when attempting to fetch resource.',
      'Load failed',
    ])
    expect(c.realWarn).toHaveBeenCalledTimes(URL_FETCH_ERRORS.length + 3)
    c.release()
  })
})
