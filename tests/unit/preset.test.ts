// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { cyUIPreset } from '../../src/tailwind/preset'
import { compileTailwind, declValues, rulesFor } from './compile-tailwind'

describe('cyUIPreset — colors', () => {
  it('exposes item-hover color', () => {
    const colors = (cyUIPreset.theme?.extend as Record<string, unknown>)?.colors as Record<
      string,
      unknown
    >
    expect(colors['item-hover']).toBe('rgb(var(--item-hover) / <alpha-value>)')
  })
})

describe('cyUIPreset — as a Tailwind 4 `@config` preset', () => {
  const compiled = compileTailwind(
    [
      `@import 'tailwindcss' source(none);`,
      `@config './fixtures/consumer.tailwind.config.ts';`,
      `@source inline('bg-chart-1 text-success-text rounded rounded-sm duration-fast ease-out ease-in-out ease-exit animate-shimmer dark:bg-muted');`,
    ].join('\n'),
  )

  it.each([
    ['.bg-chart-1', 'background-color', 'rgb(var(--chart-1) / 1)'],
    ['.text-success-text', 'color', 'rgb(var(--success-text) / 1)'],
    ['.rounded', 'border-radius', 'var(--radius)'],
    ['.rounded-sm', 'border-radius', 'var(--radius-sm)'],
    ['.duration-fast', 'transition-duration', 'var(--motion-fast)'],
    ['.ease-out', 'transition-timing-function', 'var(--ease-out)'],
    ['.ease-exit', 'transition-timing-function', 'var(--ease-exit)'],
    ['.animate-shimmer', 'animation', expect.stringMatching(/^shimmer \d+ms var\(--ease-in-out\)/)],
  ])('%s sets %s from the tokens', async (selector, prop, value) => {
    expect(declValues(await compiled, selector, prop)).toEqual([value])
  })

  // Tailwind 4 drops a theme value that is its own variable (`out: var(--ease-out)` is the
  // `--ease-out` theme key), so tailwindcss-animate was handed Tailwind's default curves.
  it.each([
    ['.ease-out', 'var(--ease-out)'],
    ['.ease-in-out', 'var(--ease-in-out)'],
    ['.ease-exit', 'var(--ease-exit)'],
  ])('%s eases keyframe animations on the brand curve', async (selector, value) => {
    expect(declValues(await compiled, selector, 'animation-timing-function')).toEqual([value])
  })

  it('keys `dark:` off the `.dark` class', async () => {
    const root = await compiled
    const selectors: string[] = []
    root.walkRules((rule) => {
      if (rule.selector.startsWith('.dark\\:bg-muted')) selectors.push(rule.selector)
    })
    expect(selectors.join(' ')).toContain('.dark *')
    expect(rulesFor(root, '.bg-muted')).toEqual([])
  })
})
