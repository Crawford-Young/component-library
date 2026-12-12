import { beforeEach, describe, expect, it, vi } from 'vitest'

const { toPng } = vi.hoisted(() => ({ toPng: vi.fn() }))
vi.mock('html-to-image', () => ({ toPng }))

import { createFeedbackCapture, openScreenshotWindow, type FeedbackCaptureTarget } from './capture'
import { FEEDBACK_WIDGET_ATTR, captureFeedbackScreenshot } from './screenshot'

interface PngOptions {
  readonly width?: number
  readonly height?: number
  readonly style?: Record<string, string>
  readonly pixelRatio: number
  readonly cacheBust: boolean
  readonly filter: (node: Node) => boolean
  readonly imagePlaceholder?: string
  readonly onImageErrorHandler?: () => unknown
}

beforeEach(() => {
  toPng.mockReset()
  toPng.mockResolvedValue('data:image/png;base64,AAAA')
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

    await expect(captureFeedbackScreenshot()).resolves.toBe('data:image/png;base64,AAAA')

    const [node, options] = toPng.mock.calls[0] as [HTMLElement, PngOptions]
    expect(node).toBe(document.documentElement)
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

    expect((toPng.mock.calls[0]?.[1] as PngOptions).pixelRatio).toBe(expected)
  })

  it('renders the whole page body for scope "page"', async () => {
    setViewport({ devicePixelRatio: 3 })

    await captureFeedbackScreenshot(undefined, { scope: 'page' })

    const [node, options] = toPng.mock.calls[0] as [HTMLElement, PngOptions]
    expect(node).toBe(document.body)
    expect(options.width).toBeUndefined()
    expect(options.style).toBeUndefined()
    expect(options.pixelRatio).toBe(2)
  })

  it('leaves the widget itself out of the picture', async () => {
    await captureFeedbackScreenshot()
    const { filter } = toPng.mock.calls[0]?.[1] as PngOptions

    const widget = document.createElement('button')
    widget.setAttribute(FEEDBACK_WIDGET_ATTR, '')
    expect(filter(widget)).toBe(false)
    expect(filter(document.createElement('div'))).toBe(true)
    expect(filter(document.createTextNode('text'))).toBe(true)
  })

  it('draws a failed image blank instead of rejecting the capture', async () => {
    await captureFeedbackScreenshot()
    const options = toPng.mock.calls[0]?.[1] as PngOptions

    expect(options.imagePlaceholder).toMatch(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/)
    expect(options.onImageErrorHandler?.()).toBeUndefined()
  })

  it('propagates a rendering failure', async () => {
    toPng.mockRejectedValue(new Error('tainted canvas'))

    await expect(captureFeedbackScreenshot()).rejects.toThrow('tainted canvas')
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
    toPng.mockImplementation(async () => {
      c.target.console.warn(NOT_FOUND_WARN)
      c.target.console.warn(FETCH_FAILED_WARN)
      return 'data:image/png;base64,AAAA'
    })

    await captureFeedbackScreenshot()

    expect(c.messages()).toEqual([])
    // The developer's own devtools still show the line, unchanged.
    expect(c.realWarn.mock.calls).toEqual([[NOT_FOUND_WARN], [FETCH_FAILED_WARN]])
    c.release()
  })

  it('ignores a repeated close, so the filter stays on for a window still open', () => {
    const c = makeConsoleCapture()
    const closeFirst = openScreenshotWindow()
    const closeSecond = openScreenshotWindow()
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
    toPng.mockImplementation(async () => {
      c.target.console.warn('slow frame', detail)
      // Not html-to-image's exact shape (one string argument): kept.
      c.target.console.warn(NOT_FOUND_WARN, detail)
      // html-to-image's warn of a fetch error message, which carries no URL: kept.
      c.target.console.warn('Failed to fetch')
      // Only warn is filtered.
      c.target.console.error(NOT_FOUND_WARN)
      return 'data:image/png;base64,AAAA'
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
    ['resolves', () => toPng.mockResolvedValue('data:image/png;base64,AAAA')],
    ['rejects', () => toPng.mockRejectedValue(new Error('tainted canvas'))],
    [
      'throws',
      () =>
        toPng.mockImplementation(() => {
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
    toPng.mockImplementation(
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
    settle[0]?.('data:image/png;base64,AAAA')
    await first
    c.target.console.warn(NOT_FOUND_WARN)
    expect(c.messages()).toEqual([])

    settle[1]?.('data:image/png;base64,BBBB')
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
    toPng.mockImplementation(async () => {
      c.target.console.warn = consumerPatch
      c.target.console.warn(NOT_FOUND_WARN)
      c.target.console.warn('consumer line')
      return 'data:image/png;base64,AAAA'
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
