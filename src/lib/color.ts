/** An sRGB colour, each channel 0-255. */
export interface Rgb {
  readonly r: number
  readonly g: number
  readonly b: number
}

/** A text colour `readableTextOn` can pick. */
export type ReadableText = '#000000' | '#ffffff'

/** Inline style for an element painted in an arbitrary colour. */
export interface CustomColorStyle {
  readonly backgroundColor: string
  readonly color: ReadableText
}

export const BLACK: Rgb = { r: 0, g: 0, b: 0 }
export const WHITE: Rgb = { r: 255, g: 255, b: 255 }

const HEX_COLOR = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i
const MAX_CHANNEL = 255
const HEX_RADIX = 16
/** WCAG 2.x sRGB linearisation: the threshold of the linear segment and its gamma curve. */
const LINEAR_THRESHOLD = 0.04045
const LINEAR_DIVISOR = 12.92
const GAMMA_OFFSET = 0.055
const GAMMA_DIVISOR = 1.055
const GAMMA = 2.4
/** WCAG 2.x luminance weights. */
const R_WEIGHT = 0.2126
const G_WEIGHT = 0.7152
const B_WEIGHT = 0.0722
/** WCAG 2.x flare term added to both luminances in a contrast ratio. */
const FLARE = 0.05

/** Parses `#rgb` or `#rrggbb` (either case). Anything else, including surrounding spaces, is null. */
export function parseHexColor(value: string): Rgb | null {
  const match = HEX_COLOR.exec(value)
  if (match === null) return null
  const digits = match[1]!
  const full =
    digits.length === 3
      ? digits
          .split('')
          .map((d) => d + d)
          .join('')
      : digits
  return {
    r: parseInt(full.slice(0, 2), HEX_RADIX),
    g: parseInt(full.slice(2, 4), HEX_RADIX),
    b: parseInt(full.slice(4, 6), HEX_RADIX),
  }
}

function linearChannel(channel: number): number {
  const c = channel / MAX_CHANNEL
  return c <= LINEAR_THRESHOLD ? c / LINEAR_DIVISOR : ((c + GAMMA_OFFSET) / GAMMA_DIVISOR) ** GAMMA
}

/** WCAG 2.x relative luminance: 0 for black, 1 for white. */
export function relativeLuminance({ r, g, b }: Rgb): number {
  return R_WEIGHT * linearChannel(r) + G_WEIGHT * linearChannel(g) + B_WEIGHT * linearChannel(b)
}

/** WCAG 2.x contrast ratio, 1 to 21, the same in either order. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + FLARE) / (Math.min(la, lb) + FLARE)
}

/**
 * Black or white, whichever has the higher contrast on `bg`. One of the two always reaches at
 * least 4.58:1 (the worst case is where both are equal), so the pick always meets AA for text.
 */
export function readableTextOn(bg: Rgb): ReadableText {
  return contrastRatio(bg, WHITE) > contrastRatio(bg, BLACK) ? '#ffffff' : '#000000'
}

function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((c) => c.toString(HEX_RADIX).padStart(2, '0')).join('')}`
}

/**
 * The background and readable text colour for a `#rgb` / `#rrggbb` value; `undefined` when the
 * value is absent or invalid, so the caller keeps its own colour classes.
 */
export function customColorStyle(hex: string | undefined): CustomColorStyle | undefined {
  if (hex === undefined) return undefined
  const rgb = parseHexColor(hex)
  if (rgb === null) return undefined
  return { backgroundColor: toHex(rgb), color: readableTextOn(rgb) }
}
