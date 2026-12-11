import { beforeEach, describe, expect, it, vi } from 'vitest'

const { toPng } = vi.hoisted(() => ({ toPng: vi.fn() }))
vi.mock('html-to-image', () => ({ toPng }))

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
