import postcss from 'postcss'
import tailwindcss, { type Config } from 'tailwindcss'
import { describe, it, expect } from 'vitest'
import { cyUIPreset } from '../../src/tailwind/preset'

describe('cyUIPreset — colors', () => {
  it('exposes item-hover color', () => {
    const colors = (cyUIPreset.theme?.extend as Record<string, unknown>)?.colors as Record<
      string,
      unknown
    >
    expect(colors['item-hover']).toBe('rgb(var(--item-hover) / <alpha-value>)')
  })
})

describe('cyUIPreset — Tailwind 3 preflight border colour', () => {
  // styles.css's `* { border-color }` now sits in the `base` cascade layer (#186), so in a
  // Tailwind 3 consumer the unlayered preflight `* { border-color }` always wins over it. The
  // preset has to hand preflight the same `--border` default, or uncoloured `border` utilities
  // fall back to Tailwind's gray-200 in dark mode.
  it('makes preflight paint uncoloured borders with --border', async () => {
    const config: Config = { presets: [cyUIPreset as Config], content: [{ raw: '' }] }
    const result = await postcss([tailwindcss(config)]).process('@tailwind base;', {
      from: undefined,
    })
    let preflightBorder: string | undefined
    result.root.walkRules((rule) => {
      if (rule.selector.replace(/\s+/g, ' ') === '*, ::before, ::after') {
        rule.walkDecls('border-color', (decl) => {
          preflightBorder = decl.value
        })
      }
    })
    expect(preflightBorder).toBe('rgb(var(--border) / 1)')
  })
})
