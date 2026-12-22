import type { Locator } from '@playwright/test'

/** An opaque `[r, g, b]` colour, channels 0-255. */
export type Rgb = readonly [number, number, number]

/** What an element shows, as painted: read through a canvas, so any CSS colour syntax works. */
export interface Paint {
  readonly text: Rgb
  /** The element's background over every background behind it. */
  readonly fill: Rgb
  readonly border: Rgb
  /** Alpha (0-1) of the element's own background. */
  readonly ownAlpha: number
}

/** Reads the painted colours of `target`. */
export function paintOf(target: Locator): Promise<Paint> {
  return target.evaluate((el) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const paint = (colors: readonly string[]): [number, number, number] => {
      ctx.clearRect(0, 0, 1, 1)
      for (const color of colors) {
        ctx.fillStyle = color
        ctx.fillRect(0, 0, 1, 1)
      }
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
      return [r!, g!, b!]
    }
    const layers: string[] = []
    for (let node: Element | null = el; node !== null; node = node.parentElement) {
      layers.unshift(getComputedStyle(node).backgroundColor)
    }
    const style = getComputedStyle(el)
    const fill = paint(['#fff', ...layers])
    const fillCss = `rgb(${fill.join(' ')})`
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = style.backgroundColor
    ctx.fillRect(0, 0, 1, 1)
    const ownAlpha = ctx.getImageData(0, 0, 1, 1).data[3]! / 255
    return {
      text: paint([fillCss, style.color]),
      fill,
      border: paint([fillCss, style.borderTopColor]),
      ownAlpha,
    }
  })
}
