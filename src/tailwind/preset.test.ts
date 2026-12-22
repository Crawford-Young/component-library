import { describe, expect, it } from 'vitest'
import { SHIMMER_PERIOD_MS } from '../lib/motion'
import { cyUIPreset } from './preset'

// animation is typed ResolvableTo<KeyValuePair> (map or plugin-utils function) — ours is a static map
const animations = cyUIPreset.theme?.extend?.animation
const animationMap = typeof animations === 'function' ? undefined : animations

describe('cyUIPreset trace animation', () => {
  it('eases the trace loop on the brand in-out curve, not linear', () => {
    const trace = animationMap?.trace
    expect(trace).toBe('trace 1.2s var(--ease-in-out) infinite')
    expect(trace).not.toContain('linear')
  })

  it('defines a brand-enter animation on the out curve at slow duration', () => {
    expect(animationMap?.['brand-enter']).toBe('brand-enter 400ms var(--ease-out) both')
  })

  it('eases the shimmer sweep on the brand in-out curve at the scale period', () => {
    expect(animationMap?.shimmer).toBe(`shimmer ${SHIMMER_PERIOD_MS}ms var(--ease-in-out) infinite`)
    expect(animationMap?.shimmer).not.toContain('linear')
  })
})

describe('cyUIPreset colors', () => {
  it('exposes accent.text wired to --accent-text', () => {
    const colors = cyUIPreset.theme?.extend?.colors
    const colorMap = typeof colors === 'function' ? undefined : colors
    const accent = colorMap?.accent
    const accentMap =
      typeof accent === 'object' ? (accent as Readonly<Record<string, unknown>>) : undefined
    expect(accentMap?.text).toBe('rgb(var(--accent-text) / <alpha-value>)')
  })
})

describe('cyUIPreset #649 colours', () => {
  const colors = cyUIPreset.theme?.extend?.colors
  const colorMap = (typeof colors === 'function' ? {} : (colors ?? {})) as Readonly<
    Record<string, unknown>
  >

  it('exposes destructive.hover, overlay and switch-thumb', () => {
    expect(colorMap.destructive).toMatchObject({
      hover: 'rgb(var(--destructive-hover) / <alpha-value>)',
    })
    expect(colorMap.overlay).toBe('rgb(var(--overlay) / <alpha-value>)')
    expect(colorMap['switch-thumb']).toBe('rgb(var(--switch-thumb) / <alpha-value>)')
  })

  it('exposes every event colour and its foreground', () => {
    expect(colorMap.event).toMatchObject({
      default: 'rgb(var(--event-default) / <alpha-value>)',
      lime: 'rgb(var(--event-lime) / <alpha-value>)',
      foreground: 'rgb(var(--event-foreground) / <alpha-value>)',
    })
    expect(Object.keys(colorMap.event as object)).toHaveLength(16)
  })
})
