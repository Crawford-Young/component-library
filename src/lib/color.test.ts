import { describe, expect, it } from 'vitest'
import {
  BLACK,
  WHITE,
  contrastRatio,
  customColorStyle,
  parseHexColor,
  readableTextOn,
  relativeLuminance,
} from './color'

/** WCAG 2.x AA minimum for normal-size text. */
const AA_TEXT = 4.5
/** Channel values swept per axis: 0, 17, 34, ... 255 (16 steps, 4096 colours). */
const SWEEP_STEP = 17
const MAX_CHANNEL = 255

describe('parseHexColor', () => {
  it('parses #rrggbb in either case', () => {
    expect(parseHexColor('#039BE5')).toEqual({ r: 3, g: 155, b: 229 })
    expect(parseHexColor('#039be5')).toEqual({ r: 3, g: 155, b: 229 })
  })

  it('expands #rgb shorthand', () => {
    expect(parseHexColor('#fA0')).toEqual({ r: 255, g: 170, b: 0 })
  })

  it.each([
    '',
    '039BE5',
    '#',
    '#12',
    '#1234',
    '#12345',
    '#1234567',
    '#12345678',
    '#ggg',
    'red',
    'rgb(0, 0, 0)',
    ' #039BE5',
    '#039BE5 ',
  ])('rejects %j', (value) => {
    expect(parseHexColor(value)).toBeNull()
  })
})

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance(BLACK)).toBe(0)
    expect(relativeLuminance(WHITE)).toBe(1)
  })

  it('uses the linear segment for dark channels and the gamma curve above it', () => {
    // 10/255 = 0.0392 <= 0.04045: linear (c / 12.92) for every channel.
    expect(relativeLuminance({ r: 10, g: 10, b: 10 })).toBeCloseTo(0.0392 / 12.92, 5)
    // Mid grey #777777 is about 0.184.
    expect(relativeLuminance({ r: 119, g: 119, b: 119 })).toBeCloseTo(0.184, 3)
  })
})

describe('contrastRatio', () => {
  it('is 21 for black on white, in either order', () => {
    expect(contrastRatio(BLACK, WHITE)).toBeCloseTo(21, 5)
    expect(contrastRatio(WHITE, BLACK)).toBeCloseTo(21, 5)
  })

  it('is 1 for a colour against itself', () => {
    expect(contrastRatio({ r: 3, g: 155, b: 229 }, { r: 3, g: 155, b: 229 })).toBe(1)
  })
})

describe('readableTextOn', () => {
  it('picks white on dark backgrounds and black on light ones', () => {
    expect(readableTextOn(BLACK)).toBe('#ffffff')
    expect(readableTextOn(parseHexColor('#616161')!)).toBe('#ffffff')
    expect(readableTextOn(WHITE)).toBe('#000000')
    expect(readableTextOn(parseHexColor('#F6BF26')!)).toBe('#000000')
  })

  it('picks whichever of black or white has the higher contrast', () => {
    for (const hex of ['#039BE5', '#33B679', '#7986CB', '#E67C73', '#8E24AA', '#D50000']) {
      const bg = parseHexColor(hex)!
      const best = Math.max(contrastRatio(bg, BLACK), contrastRatio(bg, WHITE))
      const picked = parseHexColor(readableTextOn(bg))!
      expect(contrastRatio(bg, picked)).toBe(best)
    }
  })

  it('always reaches 4.5:1 (AA text) across a sweep of the RGB cube', () => {
    let worst = Infinity
    for (let r = 0; r <= MAX_CHANNEL; r += SWEEP_STEP) {
      for (let g = 0; g <= MAX_CHANNEL; g += SWEEP_STEP) {
        for (let b = 0; b <= MAX_CHANNEL; b += SWEEP_STEP) {
          const bg = { r, g, b }
          worst = Math.min(worst, contrastRatio(bg, parseHexColor(readableTextOn(bg))!))
        }
      }
    }
    expect(worst).toBeGreaterThanOrEqual(AA_TEXT)
  })
})

describe('customColorStyle', () => {
  it('returns undefined when no colour is given', () => {
    expect(customColorStyle(undefined)).toBeUndefined()
  })

  it('returns undefined for an invalid colour, so the caller falls back to its variant', () => {
    expect(customColorStyle('tomato')).toBeUndefined()
    expect(customColorStyle('#12345')).toBeUndefined()
  })

  it('returns a normalised background plus the readable text colour', () => {
    expect(customColorStyle('#F6BF26')).toEqual({ backgroundColor: '#f6bf26', color: '#000000' })
    expect(customColorStyle('#03f')).toEqual({ backgroundColor: '#0033ff', color: '#ffffff' })
  })
})
