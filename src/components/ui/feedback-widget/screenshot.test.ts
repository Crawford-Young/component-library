import { beforeEach, describe, expect, it, vi } from 'vitest'

const { toPng } = vi.hoisted(() => ({ toPng: vi.fn() }))
vi.mock('html-to-image', () => ({ toPng }))

import { FEEDBACK_WIDGET_ATTR, captureFeedbackScreenshot } from './screenshot'

interface PngOptions {
  readonly pixelRatio: number
  readonly cacheBust: boolean
  readonly filter: (node: Node) => boolean
}

beforeEach(() => {
  toPng.mockReset()
  toPng.mockResolvedValue('data:image/png;base64,AAAA')
})

describe('captureFeedbackScreenshot', () => {
  it('renders document.body to a PNG data URL at 1x through html-to-image', async () => {
    await expect(captureFeedbackScreenshot()).resolves.toBe('data:image/png;base64,AAAA')

    const [node, options] = toPng.mock.calls[0] as [HTMLElement, PngOptions]
    expect(node).toBe(document.body)
    expect(options.pixelRatio).toBe(1)
    expect(options.cacheBust).toBe(true)
  })

  it('renders a given root', async () => {
    const root = document.createElement('main')

    await captureFeedbackScreenshot(root)

    expect(toPng.mock.calls[0]?.[0]).toBe(root)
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

  it('propagates a rendering failure', async () => {
    toPng.mockRejectedValue(new Error('tainted canvas'))

    await expect(captureFeedbackScreenshot()).rejects.toThrow('tainted canvas')
  })
})
