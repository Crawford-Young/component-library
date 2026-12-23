import { vi } from 'vitest'

export interface Drawing {
  readonly width: number
  readonly height: number
  readonly source: string
  readonly background: string | undefined
}

export interface DrawingStub {
  /** Every `drawImage` call, in order. */
  readonly drawings: Drawing[]
  /** Makes every later picture fail to load, or load again. */
  failToLoad: boolean
}

/** What html-to-image's `toSvg` returns: a percent-encoded SVG around the clone of the root. */
export function svgOf(clone: string, width: number, height: number): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject width="100%" height="100%">${clone}</foreignObject></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/**
 * happy-dom loads no picture and has no canvas: stubs both, every canvas reading as `png`. Undo
 * with `vi.unstubAllGlobals()` and `vi.restoreAllMocks()`.
 */
export function stubDrawing(png: string): DrawingStub {
  const stub: DrawingStub = { drawings: [], failToLoad: false }

  class FakeImage {
    onload: (() => void) | null = null
    onerror: ((event: Event) => void) | null = null
    private source = ''

    get src(): string {
      return this.source
    }

    set src(value: string) {
      this.source = value
      queueMicrotask(() => (stub.failToLoad ? this.onerror?.(new Event('error')) : this.onload?.()))
    }

    async decode(): Promise<void> {}
  }

  vi.stubGlobal('Image', FakeImage)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => {
    let background: string | undefined
    const context = {
      fillStyle: '',
      fillRect: () => (background = context.fillStyle),
      drawImage: (image: FakeImage, _x: number, _y: number, width: number, height: number) =>
        stub.drawings.push({ width, height, source: image.src, background }),
    }
    return context
  }) as unknown as HTMLCanvasElement['getContext'])
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(png)
  return stub
}
